import { differenceInCalendarDays } from "date-fns";
import { z } from "zod";

import { PLAN_VALIDATION } from "@/lib/constants/validation";

export const tripNameSchema = z
  .string()
  .trim()
  .min(PLAN_VALIDATION.NAME_MIN_LENGTH, "Give your trip a name with at least 3 characters")
  .max(PLAN_VALIDATION.NAME_MAX_LENGTH, "Trip name is too long");

export const planFormSchema = z
  .object({
    tripName: tripNameSchema,
    numDays: z
      .number()
      .min(PLAN_VALIDATION.DAYS_MIN, "Trip must be at least 1 day")
      .max(PLAN_VALIDATION.DAYS_MAX, `Trip length cannot exceed ${PLAN_VALIDATION.DAYS_MAX} days`),
    dateRange: z.object({ from: z.date().optional(), to: z.date().optional() }).optional(),
  })
  .superRefine(({ numDays, dateRange }, context) => {
    if (!dateRange?.from || !dateRange.to) {
      context.addIssue({
        code: "custom",
        message: "Select your possible travel dates",
        path: ["dateRange"],
      });
      return;
    }

    const daysInRange = differenceInCalendarDays(dateRange.to, dateRange.from) + 1;
    if (daysInRange < numDays) {
      context.addIssue({
        code: "custom",
        message: "Choose a date range long enough for your trip",
        path: ["dateRange"],
      });
    }
  });

export type PlanFormValues = z.input<typeof planFormSchema>;

export const planFormDefaults: PlanFormValues = {
  tripName: "",
  numDays: 7,
  dateRange: undefined,
};
