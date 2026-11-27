import { useState } from "react";
import { useResponseEditTokens } from "@/hooks/use-auth-tokens";
import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import type { ErrorComponentProps } from "@tanstack/react-router";
import { toast } from "sonner";
import { z } from "zod";

import { ApiError } from "@/lib/errors";
import { useDeleteResponse, useUpdateResponse } from "@/lib/mutations";
import { responseKeys } from "@/lib/queries";
import { getStorageRecord, STORAGE_KEYS } from "@/lib/storage";
import { PageLayout } from "@/components/layout/form-layout";
import { NavigationBlocker } from "@/components/navigation-blocker";
import { ResponseForm } from "@/components/response-form/response-form";
import { AppHeader } from "@/components/shared/app-header";
import { ErrorScreen } from "@/components/shared/error-screen";
import { NotFound } from "@/components/shared/not-found";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAppForm } from "@/components/ui/tanstack-form";

const searchSchema = z.object({
  returnUrl: z.string().optional(),
});

export const Route = createFileRoute("/response/$responseId/edit")({
  loader: async ({ context: { queryClient }, params: { responseId } }) => {
    const editTokens = getStorageRecord(STORAGE_KEYS.responseEditTokens);
    const planIds = getStorageRecord(STORAGE_KEYS.responsePlanIds);
    const editToken = editTokens[responseId];
    const storedPlanId = planIds[responseId];

    if (!editToken || !storedPlanId) return;

    try {
      await queryClient.ensureQueryData(responseKeys.withPlan(responseId, storedPlanId));
    } catch (error) {
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router pattern
      if (error instanceof ApiError && error.isNotFound) throw notFound();
      throw error;
    }
  },
  head: () => ({
    meta: [{ title: "Edit Availability | PlanTheTrip" }],
  }),
  component: EditResponsePage,
  notFoundComponent: NotFound,
  errorComponent: EditResponseErrorComponent,
  pendingComponent: () => null,
  validateSearch: searchSchema,
});

function EditResponsePage() {
  const { responseId } = Route.useParams();
  const { returnUrl } = Route.useSearch();
  const { getResponseEditToken, getResponsePlanId } = useResponseEditTokens();

  const editToken = getResponseEditToken(responseId);
  const storedPlanId = getResponsePlanId(responseId);

  if (!editToken || !storedPlanId) {
    return <NoPermissionScreen />;
  }

  return (
    <EditResponseContent
      responseId={responseId}
      storedPlanId={storedPlanId}
      returnUrl={returnUrl}
    />
  );
}

interface EditResponseContentProps {
  responseId: string;
  storedPlanId: string;
  returnUrl: string | undefined;
}

function EditResponseContent({ responseId, storedPlanId, returnUrl }: EditResponseContentProps) {
  const navigate = useNavigate({ from: Route.fullPath });
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const { plan, response } = useSuspenseQuery(responseKeys.withPlan(responseId, storedPlanId)).data;

  const otherRespondentNames = plan.responses
    .filter(existingResponse => existingResponse.id !== responseId)
    .map(existingResponse => existingResponse.name);

  const updateResponseMutation = useUpdateResponse({
    onSuccess: () => {
      form.reset(form.state.values);
      const destination = returnUrl ?? `/plan/${plan.id}`;
      queueMicrotask(() => void navigate({ to: destination }));
    },
  });

  const form = useAppForm({
    defaultValues: {
      name: response.name,
      selectedDates: response.availableDates,
    },
    onSubmit: ({ value }) => {
      updateResponseMutation.mutate({
        responseId,
        planId: plan.id,
        ...value,
      });
    },
  });

  const deleteResponseMutation = useDeleteResponse({
    onSuccess: () => {
      toast.success("Your response has been deleted");
      void navigate({ to: returnUrl ?? "/trips" });
    },
  });

  const handleDeleteRequest = () => setIsDeleteDialogOpen(true);

  const handleDeleteConfirm = () => {
    setIsDeleteDialogOpen(false);
    deleteResponseMutation.mutate({ responseId, planId: plan.id });
  };

  const isMutationActive =
    updateResponseMutation.isPending ||
    updateResponseMutation.isSuccess ||
    deleteResponseMutation.isPending;

  return (
    <PageLayout>
      <AppHeader planId={plan.id} />
      <ResponseForm
        key={responseId}
        form={form}
        startRange={plan.startRange}
        endRange={plan.endRange}
        numDays={plan.numDays}
        description={plan.name}
        existingNames={otherRespondentNames}
        isSubmitting={updateResponseMutation.isPending}
        isEditMode
        onDelete={handleDeleteRequest}
        isDeleting={deleteResponseMutation.isPending}
      />
      <form.Subscribe selector={state => state.isDirty}>
        {isDirty => (
          <NavigationBlocker
            shouldBlock={isDirty && !isMutationActive}
            onDiscard={() => form.reset()}
          />
        )}
      </form.Subscribe>
      <DeleteResponseDialog
        open={isDeleteDialogOpen}
        onOpenChange={setIsDeleteDialogOpen}
        onConfirm={handleDeleteConfirm}
      />
    </PageLayout>
  );
}

function EditResponseErrorComponent({ reset }: ErrorComponentProps) {
  return (
    <ErrorScreen
      title="Failed to load response"
      message="Please try navigating from the plan page."
      onRetry={reset}
    />
  );
}

function NoPermissionScreen() {
  return (
    <div className="bg-background-dark flex min-h-screen items-center justify-center">
      <div className="space-y-4 text-center">
        <div className="text-xl text-red-500">No edit permission</div>
        <p className="text-text-secondary">You can only edit your own responses.</p>
      </div>
    </div>
  );
}

interface DeleteResponseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
}

function DeleteResponseDialog({ open, onOpenChange, onConfirm }: DeleteResponseDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete Response</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete your response? This action cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Delete</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
