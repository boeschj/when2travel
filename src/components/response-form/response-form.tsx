import { useState } from "react";
import type { FormEvent } from "react";
import { isSameMonth } from "date-fns";

import { parseAPIDate } from "@/lib/date/types";
import type { PlanWithResponses } from "@/lib/types";
import { FormStep, FormStepActions, FormStepHeading } from "@/components/layout/form-step";
import { FormStepInput } from "@/components/layout/form-step-input";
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
import { Button } from "@/components/ui/button";
import { withForm } from "@/components/ui/tanstack-form";

import { DateInteractionSection } from "./date-interaction-section";

const RESPONSE_STEPS = {
  availability: 1,
  name: 2,
} as const;

type ResponseStep = (typeof RESPONSE_STEPS)[keyof typeof RESPONSE_STEPS];

const RESPONSE_FORM_COPY = {
  availabilityHeading: "When can you go?",
  editAvailabilityHeading: "Edit your availability",
  nameHeading: "What should we call you?",
  nameLabel: "Your name",
  namePlaceholder: "Enter your name",
  continueLabel: "Continue",
  submitLabel: "Submit availability",
  submittingLabel: "Submitting…",
  saveLabel: "Save changes",
  savingLabel: "Saving changes…",
  deleteLabel: "Delete response",
  deletingLabel: "Deleting response…",
} as const;

export interface ResponseFormValues {
  name: string;
  selectedDates: string[];
}

const responseFormDefaults: ResponseFormValues = {
  name: "",
  selectedDates: [],
};

interface ResponseFormProps {
  description: string;
  startRange: PlanWithResponses["startRange"];
  endRange: PlanWithResponses["endRange"];
  numDays: number;
  existingNames?: string[];
  isSubmitting?: boolean;
  isEditMode?: boolean;
  onDelete?: () => void;
  isDeleting?: boolean;
}

export const ResponseForm = withForm({
  defaultValues: responseFormDefaults,
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- TanStack Form withForm API pattern for render prop types
  props: {} as ResponseFormProps,
  render: function ResponseFormRender({
    form,
    startRange,
    endRange,
    numDays,
    existingNames = [],
    isSubmitting = false,
    isEditMode = false,
    onDelete,
    isDeleting = false,
    description,
  }) {
    const [step, setStep] = useState<ResponseStep>(RESPONSE_STEPS.availability);
    const [showNoDatesWarning, setShowNoDatesWarning] = useState(false);

    const isAvailabilityStep = step === RESPONSE_STEPS.availability;
    const isBusy = isSubmitting || isDeleting;
    const backAction = isAvailabilityStep ? undefined : handleBack;
    const containerClassName = isAvailabilityStep
      ? getAvailabilityWidthClassName(startRange, endRange)
      : undefined;
    const heading = getHeading(isAvailabilityStep, isEditMode);
    const stepDescription = isAvailabilityStep ? description : undefined;
    const submitLabel = isAvailabilityStep
      ? RESPONSE_FORM_COPY.continueLabel
      : getSubmitLabel(isEditMode, isSubmitting);

    function handleBack() {
      setStep(RESPONSE_STEPS.availability);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (isBusy) return;
      if (isAvailabilityStep) {
        setStep(RESPONSE_STEPS.name);
        return;
      }
      if (isEditMode && !form.state.isDirty) return;

      const nameErrors = await form.validateField("name", "submit");
      if (nameErrors.length > 0) return;

      const selectedDates = form.getFieldValue("selectedDates");
      if (selectedDates.length === 0) {
        setShowNoDatesWarning(true);
        return;
      }
      await form.handleSubmit();
    }

    function handleWarningConfirm() {
      void form.handleSubmit();
      setShowNoDatesWarning(false);
    }

    function handleWarningDismiss() {
      setShowNoDatesWarning(false);
    }

    return (
      <>
        <FormStep
          className={containerClassName}
          onSubmit={handleSubmit}
          heading={
            <FormStepHeading
              step={step}
              totalSteps={RESPONSE_STEPS.name}
              heading={heading}
              description={stepDescription}
            />
          }
          actions={
            <form.Subscribe selector={state => state.isDirty}>
              {isDirty => (
                <FormStepActions
                  submitLabel={submitLabel}
                  onBack={backAction}
                  isDisabled={isBusy || (!isAvailabilityStep && isEditMode && !isDirty)}
                />
              )}
            </form.Subscribe>
          }
        >
          <div hidden={!isAvailabilityStep}>
            <form.AppField name="selectedDates">
              {() => (
                <DateInteractionSection
                  startRange={startRange}
                  endRange={endRange}
                  numDays={numDays}
                />
              )}
            </form.AppField>
          </div>
          {!isAvailabilityStep && (
            <div className="space-y-4">
              <form.AppField
                name="name"
                validators={{ onSubmit: ({ value }) => validateName({ value, existingNames }) }}
              >
                {field => (
                  <field.Field>
                    <field.FieldControl>
                      <FormStepInput
                        autoComplete="name"
                        aria-label={RESPONSE_FORM_COPY.nameLabel}
                        placeholder={RESPONSE_FORM_COPY.namePlaceholder}
                      />
                    </field.FieldControl>
                    <field.FieldError />
                  </field.Field>
                )}
              </form.AppField>
              <DeleteResponseButton
                onDelete={onDelete}
                isDeleting={isDeleting}
                isDisabled={isBusy}
              />
            </div>
          )}
        </FormStep>
        <NoDatesWarningDialog
          isOpen={showNoDatesWarning}
          onConfirm={handleWarningConfirm}
          onDismiss={handleWarningDismiss}
        />
      </>
    );
  },
});

function getAvailabilityWidthClassName(startRange: string, endRange: string): string {
  const startDate = parseAPIDate(startRange);
  const endDate = parseAPIDate(endRange);
  const isRangeWithinOneMonth = isSameMonth(startDate, endDate);

  return isRangeWithinOneMonth ? "md:max-w-md xl:max-w-[45rem]" : "md:max-w-3xl xl:max-w-5xl";
}

function getHeading(isAvailabilityStep: boolean, isEditMode: boolean): string {
  if (!isAvailabilityStep) return RESPONSE_FORM_COPY.nameHeading;
  return isEditMode
    ? RESPONSE_FORM_COPY.editAvailabilityHeading
    : RESPONSE_FORM_COPY.availabilityHeading;
}

function getSubmitLabel(isEditMode: boolean, isSubmitting: boolean): string {
  if (isEditMode) {
    return isSubmitting ? RESPONSE_FORM_COPY.savingLabel : RESPONSE_FORM_COPY.saveLabel;
  }
  return isSubmitting ? RESPONSE_FORM_COPY.submittingLabel : RESPONSE_FORM_COPY.submitLabel;
}

interface DeleteResponseButtonProps {
  onDelete?: () => void;
  isDeleting: boolean;
  isDisabled: boolean;
}

function DeleteResponseButton({ onDelete, isDeleting, isDisabled }: DeleteResponseButtonProps) {
  if (!onDelete) return null;
  const label = isDeleting ? RESPONSE_FORM_COPY.deletingLabel : RESPONSE_FORM_COPY.deleteLabel;

  return (
    <Button
      type="button"
      variant="ghost"
      className="text-destructive hover:text-destructive"
      onClick={onDelete}
      disabled={isDisabled}
    >
      {label}
    </Button>
  );
}

interface NoDatesWarningDialogProps {
  isOpen: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
}

function NoDatesWarningDialog({ isOpen, onConfirm, onDismiss }: NoDatesWarningDialogProps) {
  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={open => !open && onDismiss()}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Wait! You have no available dates</AlertDialogTitle>
          <AlertDialogDescription>
            This will indicate you're unavailable for the entire period. Are you sure you want to
            continue?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onDismiss}>Go back</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>Submit anyway</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface ValidateNameArgs {
  value: string;
  existingNames: string[];
}

function validateName({ value, existingNames }: ValidateNameArgs): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return "Name is required";
  if (trimmed.length < 2) return "Name must be at least 2 characters";
  if (trimmed.length > 50) return "Name must be less than 50 characters";

  const isDuplicate = existingNames.some(
    existingName => existingName.toLowerCase() === trimmed.toLowerCase(),
  );
  if (isDuplicate) return "Someone with this name has already responded";

  return undefined;
}
