import { pluralize } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

import { AvailabilityActions } from "./availability-actions";
import { AvailabilityCalendar } from "./availability-calendar";
import { useDateInteractionActions, useDateInteractionValue } from "./date-interaction-context";

const SELECT_DATES_COPY = {
  instructions: "Tap a start date, then an end date.",
  compatibleWindows: "compatible",
} as const;

export function SelectDatesCard() {
  const { startRange, endRange, selectedDatesSet, compatibleWindowsCount, rangeStart } =
    useDateInteractionValue();
  const { handleDateClick } = useDateInteractionActions();

  return (
    <Card className="@container min-w-0 items-center gap-2 rounded-2xl p-3 sm:gap-3 sm:p-4 md:rounded-3xl">
      <div className="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 xl:justify-between @min-[34rem]:justify-between">
        <p className="text-muted-foreground text-center text-sm">
          {SELECT_DATES_COPY.instructions}
        </p>
        <AvailabilityActions />
      </div>
      <AvailabilityCalendar
        startRange={startRange}
        endRange={endRange}
        selectedDates={selectedDatesSet}
        rangeStart={rangeStart}
        onDateClick={handleDateClick}
      />
      <CompatibleWindowsBadge count={compatibleWindowsCount} />
    </Card>
  );
}

interface CompatibleWindowsBadgeProps {
  count: number;
}

function CompatibleWindowsBadge({ count }: CompatibleWindowsBadgeProps) {
  const windowLabel = pluralize(count, "window");
  const badgeVariantClassName =
    count > 0 ? "bg-primary text-primary-foreground" : "text-muted-foreground";

  return (
    <Badge
      variant="outline"
      className={badgeVariantClassName}
      aria-live="polite"
    >
      {count} {SELECT_DATES_COPY.compatibleWindows} {windowLabel}
    </Badge>
  );
}
