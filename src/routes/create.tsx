import { usePlanEditTokens } from "@/hooks/use-auth-tokens";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import type { InferRequestType, InferResponseType } from "hono/client";
import { toast } from "sonner";
import { z } from "zod";

import { client, parseErrorResponse } from "@/lib/api";
import { parseAPIDate, toISODateString } from "@/lib/date/types";
import { ApiError } from "@/lib/errors";
import { planKeys } from "@/lib/queries";
import { BackgroundEffects } from "@/components/layout/background-effects";
import { PageLayout } from "@/components/layout/form-layout";
import { ErrorScreen } from "@/components/shared/error-screen";
import { NotFound } from "@/components/shared/not-found";
import { useAppForm } from "@/components/ui/tanstack-form";

import { PlanForm } from "./-create/plan-form";
import { planFormDefaults, planFormSchema } from "./-create/plan-form-values";
import type { PlanFormValues } from "./-create/plan-form-values";

const $createPlan = client.plans.$post;
const $updatePlan = client.plans[":id"].$put;

type CreatePlanInput = InferRequestType<typeof $createPlan>["json"];
type CreatePlanResponse = InferResponseType<typeof $createPlan>;
type UpdatePlanInput = InferRequestType<typeof $updatePlan>["json"];
type UpdatePlanResponse = InferResponseType<typeof $updatePlan>;

const searchSchema = z.object({
  planId: z.string().optional(),
  returnUrl: z.string().optional(),
});

export const Route = createFileRoute("/create")({
  loader: async ({ context: { queryClient }, location }) => {
    const { planId } = searchSchema.parse(location.search);
    if (!planId) return;

    try {
      await queryClient.ensureQueryData(planKeys.detail(planId));
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router pattern
      if (error instanceof ApiError && error.isNotFound) throw notFound();
      throw error;
    }
  },
  head: () => ({
    meta: [{ title: "Create a Trip | PlanTheTrip" }],
  }),
  component: CreatePlanPage,
  notFoundComponent: NotFound,
  errorComponent: CreateErrorComponent,
  pendingComponent: () => null,
  validateSearch: searchSchema,
});

function CreatePlanPage() {
  const { savePlanEditToken, getPlanEditToken } = usePlanEditTokens();
  const { planId, returnUrl } = Route.useSearch();

  const isEditMode = Boolean(planId);
  const editToken = planId ? getPlanEditToken(planId) : null;

  const canEditPlan = isEditMode && editToken && planId;
  if (canEditPlan) {
    return (
      <EditModeContent
        planId={planId}
        editToken={editToken}
        returnUrl={returnUrl}
      />
    );
  }

  const isMissingEditPermission = isEditMode && !editToken;
  if (isMissingEditPermission) {
    return (
      <PageLayout>
        <BackgroundEffects />
        <PermissionDeniedState />
      </PageLayout>
    );
  }

  return <CreateModeContent savePlanEditToken={savePlanEditToken} />;
}

interface EditModeContentProps {
  planId: string;
  editToken: string;
  returnUrl: string | undefined;
}

function EditModeContent({ planId, editToken, returnUrl }: EditModeContentProps) {
  const { data: existingPlan } = useSuspenseQuery(planKeys.detail(planId));

  const { form, updatePlanMutation } = useUpdatePlanForm({
    planId,
    editToken,
    returnUrl,
    existingPlan,
  });

  return (
    <PlanForm
      key={planId}
      form={form}
      isPending={updatePlanMutation.isPending}
      planId={planId}
    />
  );
}

interface UseUpdatePlanFormProps {
  planId: string;
  editToken: string;
  returnUrl: string | undefined;
  existingPlan: { name: string; numDays: number; startRange: string; endRange: string };
}

function useUpdatePlanForm({ planId, editToken, returnUrl, existingPlan }: UseUpdatePlanFormProps) {
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const editDefaults: PlanFormValues = {
    tripName: existingPlan.name,
    numDays: existingPlan.numDays,
    dateRange: {
      from: parseAPIDate(existingPlan.startRange),
      to: parseAPIDate(existingPlan.endRange),
    },
  };

  const updatePlanMutation = useMutation({
    mutationFn: async (input: UpdatePlanInput): Promise<UpdatePlanResponse> => {
      const response = await $updatePlan({ param: { id: planId }, json: input });
      if (!response.ok) throw await parseErrorResponse(response, "Failed to update plan");
      return response.json();
    },
    onMutate: async newData => {
      await queryClient.cancelQueries({ queryKey: planKeys.detail(planId).queryKey });
      const previousPlan = queryClient.getQueryData(planKeys.detail(planId).queryKey);
      queryClient.setQueryData(planKeys.detail(planId).queryKey, (old: typeof previousPlan) =>
        old
          ? {
              ...old,
              name: newData.name,
              numDays: newData.numDays,
              startRange: newData.startRange,
              endRange: newData.endRange,
            }
          : old,
      );
      return { previousPlan };
    },
    onSuccess: () => {
      form.reset(form.state.values);
      toast.success("Plan updated successfully!");
      if (returnUrl) {
        queueMicrotask(() => void navigate({ to: returnUrl }));
      }
    },
    onError: (error: Error, _newData, context) => {
      if (context?.previousPlan) {
        queryClient.setQueryData(planKeys.detail(planId).queryKey, context.previousPlan);
      }
      toast.error(error.message || "Failed to update plan. Please try again.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: planKeys.detail(planId).queryKey });
    },
  });

  const form = useAppForm({
    defaultValues: editDefaults,
    validators: { onSubmit: planFormSchema },
    onSubmit: ({ value }) => {
      const transformed = transformFormValues(value);
      updatePlanMutation.mutate({ editToken, ...transformed });
    },
  });

  return { form, updatePlanMutation };
}

interface CreateModeContentProps {
  savePlanEditToken: (id: string, token: string) => void;
}

function CreateModeContent({ savePlanEditToken }: CreateModeContentProps) {
  const { form, createPlanMutation } = useCreatePlanForm({ savePlanEditToken });

  return (
    <PlanForm
      form={form}
      isPending={createPlanMutation.isPending}
    />
  );
}

interface UseCreatePlanFormProps {
  savePlanEditToken: (id: string, token: string) => void;
}

function useCreatePlanForm({ savePlanEditToken }: UseCreatePlanFormProps) {
  const navigate = useNavigate({ from: Route.fullPath });

  const createPlanMutation = useMutation({
    mutationFn: async (input: CreatePlanInput): Promise<CreatePlanResponse> => {
      const response = await $createPlan({ json: input });
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- Runtime check for error responses
      if (!response.ok) throw await parseErrorResponse(response, "Failed to create plan");
      return response.json();
    },
    onSuccess: createdPlan => {
      savePlanEditToken(createdPlan.id, createdPlan.editToken);
      toast.success("Plan created successfully!");
      void navigate({ to: "/plan/$planId/share", params: { planId: createdPlan.id } });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Failed to create plan. Please try again.");
    },
  });

  const form = useAppForm({
    defaultValues: planFormDefaults,
    validators: { onSubmit: planFormSchema },
    onSubmit: ({ value }) => {
      const transformed = transformFormValues(value);
      createPlanMutation.mutate(transformed);
    },
  });

  return { form, createPlanMutation };
}

function CreateErrorComponent({ reset }: ErrorComponentProps) {
  return (
    <ErrorScreen
      title="Something went wrong"
      message="We couldn't load this page. Please try again."
      onRetry={reset}
    />
  );
}

function PermissionDeniedState() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <div className="text-foreground">You don't have permission to edit this plan.</div>
    </div>
  );
}

function transformFormValues(values: PlanFormValues) {
  const { from, to } = values.dateRange ?? {};
  if (!from || !to) throw new Error("Date range is required");

  const trimmedName = values.tripName.trim();
  const startDateString = toISODateString(from);
  const endDateString = toISODateString(to);

  return {
    name: trimmedName,
    numDays: values.numDays,
    startRange: startDateString,
    endRange: endDateString,
  };
}
