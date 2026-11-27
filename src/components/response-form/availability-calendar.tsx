import { useState } from "react";
import { useIsMobile } from "@/hooks/use-is-mobile";
import { isSameMonth, startOfMonth } from "date-fns";
import type { DayButtonProps } from "react-day-picker";

import { parseAPIDate } from "@/lib/date/types";
import { cn } from "@/lib/utils";
import { CalendarProvider } from "@/components/calendar/calendar-context";
import { DayButton } from "@/components/calendar/day-button";
import { Calendar } from "@/components/ui/calendar";

interface AvailabilityCalendarProps {
  startRange: string;
  endRange: string;
  selectedDates: Set<string>;
  onDateClick: (date: Date) => void;
  rangeStart: Date | null;
}

const CALENDAR_CLASS_NAMES = {
  months: "grid grid-flow-col auto-cols-fr gap-6",
  month: "flex min-w-0 flex-col",
  month_caption: "flex items-center justify-center h-11 mb-2",
  caption_label: "text-foreground text-base font-bold sm:text-lg",
  nav: "absolute inset-x-0 top-0 flex items-center justify-between h-11",
  button_previous:
    "size-11 rounded-full hover:bg-white/10 text-foreground aria-disabled:opacity-30",
  button_next: "size-11 rounded-full hover:bg-white/10 text-foreground aria-disabled:opacity-30",
  weekdays: "grid grid-cols-7 gap-x-1 sm:gap-x-2",
  weekday: "text-muted-foreground font-bold text-xs uppercase tracking-wider text-center",
  week: "grid grid-cols-7 gap-x-1 mt-1.5 sm:gap-x-2 sm:mt-2",
  day: "flex aspect-square max-h-11 w-full min-w-0 items-center justify-center",
};

export function AvailabilityCalendar({
  startRange,
  endRange,
  selectedDates,
  onDateClick,
  rangeStart,
}: AvailabilityCalendarProps) {
  const startDate = parseAPIDate(startRange);
  const endDate = parseAPIDate(endRange);
  const startMonth = startOfMonth(startDate);
  const endMonth = startOfMonth(endDate);
  const [currentMonth, setCurrentMonth] = useState(startMonth);
  const isMobile = useIsMobile();

  const isRangeWithinOneMonth = isSameMonth(startMonth, endMonth);
  const isSingleMonth = isMobile || isRangeWithinOneMonth;
  const numberOfMonths = isSingleMonth ? 1 : 2;
  const calendarClassName = cn("w-full bg-transparent p-0", {
    "max-w-84": isSingleMonth,
    "max-w-174": !isSingleMonth,
  });
  const unavailableDates = [{ before: startDate }, { after: endDate }];
  const availabilityContext = { selectedDates, rangeStart, onDateClick };

  return (
    <CalendarProvider value={availabilityContext}>
      <Calendar
        mode="single"
        month={currentMonth}
        onMonthChange={setCurrentMonth}
        numberOfMonths={numberOfMonths}
        startMonth={startMonth}
        endMonth={endMonth}
        hideNavigation={isRangeWithinOneMonth}
        showOutsideDays={false}
        fixedWeeks={!isSingleMonth}
        weekStartsOn={0}
        disabled={unavailableDates}
        className={calendarClassName}
        classNames={CALENDAR_CLASS_NAMES}
        components={{ DayButton: AvailabilityDayButton }}
      />
    </CalendarProvider>
  );
}

function AvailabilityDayButton(props: DayButtonProps) {
  return (
    <DayButton
      {...props}
      mode="multiselect"
      className="aspect-square h-auto w-full max-w-11 md:h-auto md:w-full"
    />
  );
}
