import { addMonths, eachDayOfInterval, format } from "date-fns";
import type { DayButtonProps } from "react-day-picker";

import { DATE_FORMATS } from "@/lib/date/constants";
import { parseAPIDate, toISODateString } from "@/lib/date/types";
import type { PlanResponse } from "@/lib/types";
import { cn } from "@/lib/utils";
import { CalendarProvider, type AvailabilityData } from "@/components/calendar/calendar-context";
import { CalendarNavHeader } from "@/components/calendar/calendar-nav-header";
import { HeatmapDayButton } from "@/components/calendar/heatmap-day-button";
import { useMonthNavigation } from "@/components/calendar/use-month-navigation";
import { Calendar } from "@/components/ui/calendar";

import { useResultsActions, useResultsValue } from "./results-context";

interface ResultsCalendarProps {
  showNavigation?: boolean;
  className?: string;
  numberOfMonths?: 1 | 2;
  compact?: boolean;
}

const HIDDEN_CAPTION_CLASSES = { nav: "hidden", month_caption: "hidden" };
const COMPACT_CALENDAR_CLASSES = {
  ...HIDDEN_CAPTION_CLASSES,
  weekdays: "grid grid-cols-7 gap-x-1",
  weekday: "text-muted-foreground text-center text-xs font-medium",
  week: "mt-1 grid grid-cols-7 gap-x-1",
  day: "flex aspect-square max-h-9.5 w-full min-w-0 items-center justify-center",
};
const DEFAULT_MONTH_LAYOUT = {
  panelClassName: "",
  contentClassName: "flex flex-col gap-4",
  calendarClassName:
    "bg-transparent p-0 [--cell-size:--spacing(11)] md:[--cell-size:--spacing(12)]",
  calendarClassNames: HIDDEN_CAPTION_CLASSES,
  DayButton: HeatmapDayButton,
};
const COMPACT_MONTH_LAYOUT = {
  panelClassName: "w-full max-w-72",
  contentClassName: "flex w-full min-w-0 flex-col gap-2",
  calendarClassName: "w-full bg-transparent p-0",
  calendarClassNames: COMPACT_CALENDAR_CLASSES,
  DayButton: CompactHeatmapDayButton,
};

interface MonthPanelProps {
  month: Date;
  dateRange: { start: Date; end: Date };
  isFirst: boolean;
  isLast: boolean;
  isSingleVisible: boolean;
  showNavigation: boolean;
  showDivider: boolean;
  onPrevious: () => void;
  onNext: () => void;
  onMonthChange: (month: Date) => void;
  compact: boolean;
}

export function ResultsCalendar({
  showNavigation = true,
  className,
  numberOfMonths = 2,
  compact = false,
}: ResultsCalendarProps) {
  const { plan, selectedRespondentId, respondentColorMap } = useResultsValue();
  const { onDateClick } = useResultsActions();

  const {
    month: currentMonth,
    setMonth: setCurrentMonth,
    goToPrevious,
    goToNext,
  } = useMonthNavigation(parseAPIDate(plan.startRange));

  const dateRange = { start: parseAPIDate(plan.startRange), end: parseAPIDate(plan.endRange) };
  const responses = plan.responses ?? [];
  const availabilityMap = buildAvailabilityMap(dateRange, responses);
  const heatmapContext = { availabilityMap, selectedRespondentId, respondentColorMap, onDateClick };
  const hasMultipleMonths = numberOfMonths > 1;
  const months = hasMultipleMonths ? [currentMonth, addMonths(currentMonth, 1)] : [currentMonth];
  const layoutClassName = cn(
    compact && "mx-auto grid w-full max-w-[38rem] grid-cols-1 justify-items-center gap-4",
    compact && hasMultipleMonths && "md:grid-cols-2",
    !compact && "flex flex-wrap justify-center gap-4 md:gap-0",
    className,
  );

  return (
    <CalendarProvider value={heatmapContext}>
      <div className={layoutClassName}>
        {months.map((month, index) => {
          const isFirst = index === 0;
          const isLast = index === months.length - 1;

          return (
            <MonthPanel
              key={format(month, DATE_FORMATS.ISO_MONTH)}
              month={month}
              dateRange={dateRange}
              isFirst={isFirst}
              isLast={isLast}
              isSingleVisible={isFirst && hasMultipleMonths}
              showNavigation={showNavigation}
              showDivider={isFirst && hasMultipleMonths && !compact}
              onPrevious={goToPrevious}
              onNext={goToNext}
              onMonthChange={setCurrentMonth}
              compact={compact}
            />
          );
        })}
      </div>
    </CalendarProvider>
  );
}

function MonthPanel({
  month,
  dateRange,
  isFirst,
  isLast,
  isSingleVisible,
  showNavigation,
  showDivider,
  onPrevious,
  onNext,
  onMonthChange,
  compact,
}: MonthPanelProps) {
  const showNextButton = showNavigation && (isLast || isSingleVisible);
  const nextButtonHiddenOnDesktop = isSingleVisible && !isLast;
  const layout = compact ? COMPACT_MONTH_LAYOUT : DEFAULT_MONTH_LAYOUT;
  const panelClassName = cn("flex min-w-0", !isFirst && "hidden md:flex", layout.panelClassName);

  return (
    <div className={panelClassName}>
      <div className={layout.contentClassName}>
        <CalendarNavHeader
          month={month}
          onPrevious={onPrevious}
          onNext={onNext}
          showPrevious={showNavigation && isFirst}
          showNext={showNextButton}
          nextClassName={nextButtonHiddenOnDesktop ? "md:invisible" : undefined}
        />

        <Calendar
          mode="single"
          month={month}
          onMonthChange={onMonthChange}
          showOutsideDays
          fixedWeeks
          weekStartsOn={1}
          disabled={[{ before: dateRange.start }, { after: dateRange.end }]}
          className={layout.calendarClassName}
          classNames={layout.calendarClassNames}
          components={{ DayButton: layout.DayButton }}
        />
      </div>
      {showDivider && <div className="bg-border mx-6 hidden w-px self-stretch md:block" />}
    </div>
  );
}

function CompactHeatmapDayButton(props: DayButtonProps) {
  return (
    <HeatmapDayButton
      {...props}
      className="aspect-square h-auto min-h-0 w-full max-w-9.5 min-w-0 md:h-auto md:w-full [&>span]:size-[90%]"
    />
  );
}

function buildAvailabilityMap(
  dateRange: { start: Date; end: Date },
  responses: Pick<PlanResponse, "id" | "name" | "availableDates">[],
): Map<string, AvailabilityData> {
  const map = new Map<string, AvailabilityData>();

  const allDates = eachDayOfInterval({ start: dateRange.start, end: dateRange.end });
  for (const date of allDates) {
    const dateStr = toISODateString(date);
    map.set(dateStr, {
      date: dateStr,
      availableCount: 0,
      totalCount: responses.length,
      respondentIds: [],
    });
  }

  for (const response of responses) {
    for (const dateStr of response.availableDates) {
      const data = map.get(dateStr);
      if (data) {
        data.availableCount += 1;
        data.respondentIds.push(response.id);
      }
    }
  }

  return map;
}
