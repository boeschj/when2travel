import { useResponseEditTokens } from "@/hooks/use-auth-tokens";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";

import { client, parseErrorResponse } from "@/lib/api";
import { formatDateFull, formatDateShort } from "@/lib/date/formatter";
import { assertISODateString } from "@/lib/date/types";
import { planKeys } from "@/lib/queries";
import { getStorageRecord, STORAGE_KEYS } from "@/lib/storage";
import type { PlanResponse, PlanWithResponses } from "@/lib/types";
import { pluralize } from "@/lib/utils";
import { BackgroundEffects } from "@/components/layout/background-effects";
import { NavigationBlocker } from "@/components/navigation-blocker";
import { ResponseForm } from "@/components/response-form/response-form";
import type { ResponseFormValues } from "@/components/response-form/response-form";
import { ErrorScreen } from "@/components/shared/error-screen";
import { useAppForm } from "@/components/ui/tanstack-form";

const $createResponse = client.responses.$post;

const searchSchema = z.object({
  returnUrl: z.string().optional(),
});

export const Route = createFileRoute("/plan/$planId/respond")({
  head: () => ({
    meta: [{ title: "Add Your Availability | PlanTheTrip" }],
  }),
  beforeLoad: ({ params }) => {
    const responsePlanIds = getStorageRecord(STORAGE_KEYS.responsePlanIds);
    const hasExistingResponse = Object.values(responsePlanIds).includes(params.planId);

    if (hasExistingResponse) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router pattern
      throw redirect({ to: "/plan/$planId", params: { planId: params.planId }, replace: true });
    }
  },
  component: MarkAvailabilityPage,
  errorComponent: RespondErrorComponent,
  pendingComponent: () => null,
  validateSearch: searchSchema,
});

function MarkAvailabilityPage() {
  const { planId } = Route.useParams();
  const { returnUrl } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const queryClient = useQueryClient();
  const { saveResponseEditToken } = useResponseEditTokens();
  const { data: plan } = useSuspenseQuery(planKeys.detail(planId));

  const createResponseMutation = useMutation({
    mutationFn: async ({ name, selectedDates }: { name: string; selectedDates: string[] }) => {
      const response = await $createResponse({
        json: {
          planId,
          name: name.trim(),
          availableDates: [...selectedDates].sort((a, b) => a.localeCompare(b)),
        },
      });
      if (!response.ok) {
        const error = await parseErrorResponse(response, "Failed to submit availability");
        throw error;
      }
      const responseData = await response.json();
      return responseData;
    },
    onMutate: async ({ name, selectedDates }) => {
      const planDetailQueryKey = planKeys.detail(planId).queryKey;
      await queryClient.cancelQueries({ queryKey: planDetailQueryKey });

      const previousPlan = queryClient.getQueryData<PlanWithResponses>(planDetailQueryKey);

      const sortedDates = [...selectedDates].sort((a, b) => a.localeCompare(b));
      const optimisticResponse = {
        id: `temp-${Date.now()}`,
        planId,
        name: name.trim(),
        availableDates: sortedDates,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } satisfies PlanResponse;

      queryClient.setQueryData<PlanWithResponses>(planDetailQueryKey, cachedPlan => {
        if (!cachedPlan) return cachedPlan;
        return { ...cachedPlan, responses: [...cachedPlan.responses, optimisticResponse] };
      });

      return { previousPlan, planDetailQueryKey };
    },
    onSuccess: responseData => {
      saveResponseEditToken({ responseId: responseData.id, token: responseData.editToken, planId });
      toast.success("Your availability has been submitted!");
      const destination = returnUrl ?? `/plan/${planId}`;
      void navigate({ to: destination });
    },
    onError: (error, _variables, context) => {
      if (context?.previousPlan) {
        queryClient.setQueryData<PlanWithResponses>(
          context.planDetailQueryKey,
          context.previousPlan,
        );
      }
      toast.error(error.message || "Failed to submit availability. Please try again.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: planKeys.detail(planId).queryKey });
    },
  });

  const responseFormDefaults: ResponseFormValues = {
    name: "",
    selectedDates: [],
  };

  const form = useAppForm({
    defaultValues: responseFormDefaults,
    onSubmit: ({ value }) => {
      createResponseMutation.mutate(value);
    },
  });

  const formattedStartDate = formatDateShort(assertISODateString(plan.startRange));
  const formattedEndDate = formatDateFull(assertISODateString(plan.endRange));
  const durationLabel = `${plan.numDays} ${pluralize(plan.numDays, "day")}`;

  const existingRespondentNames = plan.responses.map(r => r.name);

  const planDescription = `${plan.name} · ${durationLabel} · ${formattedStartDate} – ${formattedEndDate}`;
  const isSaving = createResponseMutation.isPending || createResponseMutation.isSuccess;

  return (
    <>
      <BackgroundEffects />
      <form.Subscribe selector={state => state.isDirty}>
        {isDirty => (
          <NavigationBlocker
            shouldBlock={isDirty && !isSaving}
            onDiscard={() => form.reset()}
          />
        )}
      </form.Subscribe>
      <ResponseForm
        key={planId}
        form={form}
        startRange={plan.startRange}
        endRange={plan.endRange}
        numDays={plan.numDays}
        description={planDescription}
        existingNames={existingRespondentNames}
        isSubmitting={createResponseMutation.isPending}
      />
    </>
  );
}

function RespondErrorComponent({ reset }: ErrorComponentProps) {
  return (
    <ErrorScreen
      title="Something went wrong"
      message="We couldn't load this page. Please try again."
      onRetry={reset}
    />
  );
}
