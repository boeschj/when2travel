import { useFormFieldContext } from "@/components/ui/tanstack-form";

import { DateInteractionProvider } from "./date-interaction-context";
import { ManageDatesCard } from "./manage-dates-card";
import { SelectDatesCard } from "./select-dates-card";
import { useDateInteraction } from "./use-date-interaction";

interface DateInteractionSectionProps {
  startRange: string;
  endRange: string;
  numDays: number;
}

export function DateInteractionSection({
  startRange,
  endRange,
  numDays,
}: DateInteractionSectionProps) {
  const field = useFormFieldContext<string[]>();
  const dateInteraction = useDateInteraction({
    startRange,
    endRange,
    numDays,
    selectedDates: field.state.value,
    onDatesChange: field.handleChange,
  });

  return (
    <DateInteractionProvider
      startRange={startRange}
      endRange={endRange}
      {...dateInteraction}
    >
      <div className="grid min-w-0 xl:grid-cols-[minmax(0,1fr)_18rem] xl:gap-4">
        <SelectDatesCard />
        <div className="relative hidden xl:block">
          <div className="absolute inset-0">
            <ManageDatesCard />
          </div>
        </div>
      </div>
    </DateInteractionProvider>
  );
}
