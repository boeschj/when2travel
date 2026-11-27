import { useState } from "react";
import { addMonths, isBefore, startOfDay, startOfMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ChevronProps, DateRange } from "react-day-picker";

import { formatRangeDisplay } from "@/lib/date/formatter";
import { toISODateString } from "@/lib/date/types";
import { cn } from "@/lib/utils";
import { CalendarDropdown } from "@/components/calendar/calendar-dropdown";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card } from "@/components/ui/card";
import { useFormFieldContext } from "@/components/ui/tanstack-form";

import type { PlanFormValues } from "./plan-form-values";

const MAX_MONTHS_AHEAD = 24;
const SUNDAY = 0;

const DATE_RANGE_COPY = {
  clear: "Clear",
  empty: "No dates selected",
} as const;

export function DateRangeField() {
  const field = useFormFieldContext<PlanFormValues["dateRange"]>();
  const today = startOfDay(new Date());
  const { from, to } = field.state.value ?? {};
  const selectedDateRange = from ? { from, to } : undefined;
  const initialMonth = selectedDateRange?.from ?? today;
  const [displayedMonth, setDisplayedMonth] = useState(initialMonth);

  const isClearButtonHidden = !selectedDateRange?.from;
  const selectionLabel = formatSelection(selectedDateRange);
  const earliestSelectableMonth = startOfMonth(today);
  const monthAtMaxRange = addMonths(today, MAX_MONTHS_AHEAD);
  const latestSelectableMonth = startOfMonth(monthAtMaxRange);

  const emptySelection: DateRange | undefined = undefined;
  const clearSelection = () => field.handleChange(emptySelection);

  const updateSelectedDateRange = (selectedRange: DateRange | undefined) => {
    if (selectedRange) {
      const firstDate = selectedRange.from;
      const secondDate = selectedRange.to;
      const normalizedDateRange = normalizeToChronologicalDates(firstDate, secondDate);
      field.handleChange(normalizedDateRange);
    } else {
      clearSelection();
    }
  };

  return (
    <Card className="gap-2 rounded-2xl p-3 sm:p-4 md:rounded-3xl">
      <Calendar
        mode="range"
        selected={selectedDateRange}
        onSelect={updateSelectedDateRange}
        month={displayedMonth}
        onMonthChange={setDisplayedMonth}
        captionLayout="dropdown"
        startMonth={earliestSelectableMonth}
        endMonth={latestSelectableMonth}
        disabled={{ before: today }}
        showOutsideDays={false}
        fixedWeeks
        weekStartsOn={SUNDAY}
        className="mx-auto w-full bg-transparent p-0 [--cell-size:--spacing(7)] [--date-cell-size:--spacing(11)] sm:[@media(max-height:46rem)]:[--date-cell-size:--spacing(9)]"
        classNames={{
          month_caption: "flex items-center justify-center w-full h-11",
          dropdowns: "flex items-center gap-1",
          weekdays: "grid grid-cols-7 gap-x-1 mt-2",
          weekday: "text-muted-foreground font-bold text-xs uppercase tracking-wider text-center",
          week: "grid grid-cols-7 gap-x-1 mt-1",
          day: "flex aspect-square max-h-(--date-cell-size) w-full items-center justify-center [&>button]:max-w-(--date-cell-size)",
          nav: "absolute inset-x-0 top-0 flex items-center justify-between h-11",
          button_previous:
            "size-11 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed",
          button_next:
            "size-11 text-muted-foreground hover:text-foreground disabled:opacity-30 disabled:cursor-not-allowed",
        }}
        components={{
          Dropdown: CalendarDropdown,
          Chevron: CalendarChevron,
        }}
      />
      <DateRangeFieldFooter
        selectionLabel={selectionLabel}
        onClear={clearSelection}
        isClearButtonHidden={isClearButtonHidden}
      />
    </Card>
  );
}

interface DateRangeFieldFooterProps {
  selectionLabel: string;
  onClear: () => void;
  isClearButtonHidden: boolean;
}

function DateRangeFieldFooter({
  selectionLabel,
  onClear,
  isClearButtonHidden,
}: DateRangeFieldFooterProps) {
  const clearButtonClassName = cn("h-11", isClearButtonHidden && "invisible");

  return (
    <div className="flex items-center justify-between gap-2">
      <p
        className="text-muted-foreground text-sm"
        aria-live="polite"
      >
        {selectionLabel}
      </p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onClear}
        className={clearButtonClassName}
      >
        {DATE_RANGE_COPY.clear}
      </Button>
    </div>
  );
}

function formatSelection(dateRange: DateRange | undefined): string {
  if (!dateRange?.from) return DATE_RANGE_COPY.empty;
  const firstDay = toISODateString(dateRange.from);
  const lastDay = toISODateString(dateRange.to ?? dateRange.from);
  const formattedRange = formatRangeDisplay(firstDay, lastDay);
  return formattedRange;
}

const CHEVRON_ICONS = {
  left: ChevronLeft,
  right: ChevronRight,
} as const;

type HorizontalOrientation = keyof typeof CHEVRON_ICONS;

function CalendarChevron({ orientation = "left" }: ChevronProps) {
  const normalizedOrientation: HorizontalOrientation =
    orientation === "left" || orientation === "right" ? orientation : "left";
  const ChevronIcon = CHEVRON_ICONS[normalizedOrientation];

  return (
    <Button
      variant="ghost"
      size="icon-sm"
      asChild
    >
      <ChevronIcon className="size-5 p-1" />
    </Button>
  );
}

function normalizeToChronologicalDates(
  firstSelectedDate: Date | undefined,
  secondSelectedDate: Date | undefined,
): DateRange {
  const areBothDatesSelected = firstSelectedDate && secondSelectedDate;
  const areDatesInReverseOrder =
    areBothDatesSelected && isBefore(secondSelectedDate, firstSelectedDate);

  if (areDatesInReverseOrder) {
    return { from: secondSelectedDate, to: firstSelectedDate };
  }

  return { from: firstSelectedDate, to: secondSelectedDate };
}
