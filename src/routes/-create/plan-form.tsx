import { useState } from "react";
import type { FormEvent } from "react";
import { useStore } from "@tanstack/react-form";

import { PLAN_VALIDATION } from "@/lib/constants/validation";
import { pluralize } from "@/lib/utils";
import { PageLayout } from "@/components/layout/form-layout";
import { FormStep, FormStepActions, FormStepHeading } from "@/components/layout/form-step";
import { FormStepInput } from "@/components/layout/form-step-input";
import { NavigationBlocker } from "@/components/navigation-blocker";
import { AppHeader } from "@/components/shared/app-header";
import { withForm } from "@/components/ui/tanstack-form";

import { DateRangeField } from "./date-range-field";
import { DurationPicker } from "./duration-picker";
import { planFormDefaults, tripNameSchema } from "./plan-form-values";

const PLAN_STEPS = {
  name: 1,
  duration: 2,
  dates: 3,
} as const;

type PlanStep = (typeof PLAN_STEPS)[keyof typeof PLAN_STEPS];

const STEP_HEADINGS = {
  [PLAN_STEPS.name]: "What’s the trip called?",
  [PLAN_STEPS.duration]: "How long is the trip?",
  [PLAN_STEPS.dates]: "When could you travel?",
} as const;

const PLAN_FORM_COPY = {
  nameLabel: "Trip name",
  namePlaceholder: "e.g. South Carolina 2027",
  durationDescription: "Count the days in a row everyone needs to be available.",
  continueLabel: "Continue",
  createLabel: "Create trip",
  creatingLabel: "Creating trip…",
  saveLabel: "Save changes",
  savingLabel: "Saving changes…",
} as const;

interface PlanFormProps {
  isPending: boolean;
  planId?: string;
}

export const PlanForm = withForm({
  defaultValues: planFormDefaults,
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- TanStack Form withForm API pattern for render prop types
  props: {} as PlanFormProps,
  render: function PlanFormRender({ form, isPending, planId }) {
    const [step, setStep] = useState<PlanStep>(PLAN_STEPS.name);
    const numDays = useStore(form.store, state => state.values.numDays);

    const isNameStep = step === PLAN_STEPS.name;
    const isDurationStep = step === PLAN_STEPS.duration;
    const isDatesStep = step === PLAN_STEPS.dates;
    const isEditMode = Boolean(planId);
    const backAction = isNameStep ? undefined : handleBack;
    const submitLabel = getSubmitLabel({ isDatesStep, isEditMode, isPending });
    const descriptions = {
      [PLAN_STEPS.name]: undefined,
      [PLAN_STEPS.duration]: PLAN_FORM_COPY.durationDescription,
      [PLAN_STEPS.dates]: formatDateRangeInstructions(numDays),
    };
    const description = descriptions[step];

    function handleBack() {
      setStep(isDatesStep ? PLAN_STEPS.duration : PLAN_STEPS.name);
    }

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
      event.preventDefault();
      if (isPending) return;
      if (isNameStep) {
        const errors = await form.validateField("tripName", "blur");
        if (errors.length === 0) setStep(PLAN_STEPS.duration);
        return;
      }
      if (isDurationStep) {
        setStep(PLAN_STEPS.dates);
        return;
      }
      if (isEditMode && !form.state.isDirty) return;
      await form.handleSubmit();
    }

    return (
      <PageLayout>
        <AppHeader planId={planId} />
        <FormStep
          onSubmit={handleSubmit}
          heading={
            <FormStepHeading
              step={step}
              totalSteps={PLAN_STEPS.dates}
              heading={STEP_HEADINGS[step]}
              description={description}
            />
          }
          actions={
            <form.Subscribe selector={state => state.isDirty}>
              {isDirty => (
                <FormStepActions
                  submitLabel={submitLabel}
                  onBack={backAction}
                  isDisabled={isPending || (isDatesStep && isEditMode && !isDirty)}
                />
              )}
            </form.Subscribe>
          }
        >
          {isNameStep && (
            <form.AppField
              name="tripName"
              validators={{ onBlur: tripNameSchema }}
            >
              {field => (
                <field.Field>
                  <field.FieldControl>
                    <FormStepInput
                      aria-label={PLAN_FORM_COPY.nameLabel}
                      placeholder={PLAN_FORM_COPY.namePlaceholder}
                      maxLength={PLAN_VALIDATION.NAME_MAX_LENGTH}
                    />
                  </field.FieldControl>
                  <field.FieldError />
                </field.Field>
              )}
            </form.AppField>
          )}
          {isDurationStep && (
            <form.AppField name="numDays">{() => <DurationPicker />}</form.AppField>
          )}
          {isDatesStep && (
            <form.AppField name="dateRange">
              {field => (
                <field.Field>
                  <DateRangeField />
                  <field.FieldError />
                </field.Field>
              )}
            </form.AppField>
          )}
        </FormStep>
        {isEditMode && (
          <form.Subscribe selector={state => state.isDirty}>
            {isDirty => (
              <NavigationBlocker
                shouldBlock={isDirty && !isPending}
                onDiscard={() => form.reset()}
              />
            )}
          </form.Subscribe>
        )}
      </PageLayout>
    );
  },
});

function getSubmitLabel({
  isDatesStep,
  isEditMode,
  isPending,
}: {
  isDatesStep: boolean;
  isEditMode: boolean;
  isPending: boolean;
}): string {
  if (!isDatesStep) return PLAN_FORM_COPY.continueLabel;
  if (isEditMode) return isPending ? PLAN_FORM_COPY.savingLabel : PLAN_FORM_COPY.saveLabel;
  return isPending ? PLAN_FORM_COPY.creatingLabel : PLAN_FORM_COPY.createLabel;
}

function formatDateRangeInstructions(numDays: number): string {
  const dayLabel = pluralize(numDays, "day");
  return `Choose a start and end date at least ${numDays} ${dayLabel} long in total.`;
}
