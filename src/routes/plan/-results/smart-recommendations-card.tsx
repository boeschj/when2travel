import { useState } from "react";
import { useShare } from "@/hooks/use-clipboard";
import { Calendar, Pencil, Plane, Share2, UserPlus } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";

import { AlternativeSuggestionsModal } from "./alternative-suggestions-modal";
import type { AlternativeWindow, ShorterTripSuggestion } from "./availability-analysis";
import type { Recommendation, RecommendationResult } from "./recommendation-types";
import { RECOMMENDATION_KIND } from "./recommendation-types";
import {
  buildGoogleCalendarUrl,
  deriveAvailabilityText,
  derivePersonalizedCTA,
  formatDateRangeDisplay,
  getStatusIcon,
  getStatusStyles,
} from "./recommendation-utils";
import type { PersonalizedCTA } from "./recommendation-utils";

const ACTION_MODE = {
  DURATION_EDIT: "duration_edit",
  PERFECT_MATCH: "perfect_match",
  ADD_DATES: "add_dates",
  BLOCKER_CTA: "blocker_cta",
  GENERIC_EDIT: "generic_edit",
} as const;

type ActionMode = (typeof ACTION_MODE)[keyof typeof ACTION_MODE];

const OPTIONS_VIEW = {
  ALTERNATIVES: "alternatives",
  SHORTER_TRIP: "shorter-trip",
} as const;

type OptionsView = (typeof OPTIONS_VIEW)[keyof typeof OPTIONS_VIEW];

const RECOMMENDATION_COPY = {
  datesLabel: "Your ideal trip dates are",
  allShorterWindows: "See all shorter trip dates",
} as const;

const SHORTER_WINDOW_PREVIEW_COUNT = 2;

interface SmartRecommendationsCardProps {
  recommendationResult: RecommendationResult;
  planName: string;
  isCreator: boolean;
  hasResponded: boolean;
  currentUserResponseId?: string;
  onEditPlan: () => void;
  onEditAvailability: () => void;
  onEditDuration?: () => void;
  className?: string;
}

export function SmartRecommendationsCard({
  recommendationResult,
  planName,
  isCreator,
  hasResponded,
  currentUserResponseId,
  onEditPlan,
  onEditAvailability,
  onEditDuration,
  className,
}: SmartRecommendationsCardProps) {
  const { share } = useShare();
  const [optionsView, setOptionsView] = useState<OptionsView | null>(null);

  const { primary, alternativeWindows } = recommendationResult;
  const isPerfect = primary.kind === RECOMMENDATION_KIND.PERFECT_MATCH;
  const shorterTripSuggestion = getShorterTripSuggestion(primary);

  const StatusIcon = getStatusIcon(primary.status);
  const statusStyles = getStatusStyles(primary.status);

  const personalizedCTA = derivePersonalizedCTA({
    recommendation: primary,
    currentUserResponseId,
  });
  const actionMode = deriveActionMode({
    primary,
    hasResponded,
    hasEditDurationCallback: !!onEditDuration,
    personalizedCTA,
  });

  const dateRangeDisplay =
    primary.bestWindow && formatDateRangeDisplay(primary.bestWindow.start, primary.bestWindow.end);
  const availabilityText = deriveAvailabilityText(primary.bestWindow);

  const hasAlternatives = alternativeWindows.length > 0;
  const showAdviceBox = !isPerfect;
  const showShorterTripWindows = !!shorterTripSuggestion;
  const dialogWindows =
    optionsView === OPTIONS_VIEW.SHORTER_TRIP ? shorterTripSuggestion?.windows : alternativeWindows;

  const handleAddToCalendar = () => {
    if (!primary.bestWindow) return;
    const calendarUrl = buildGoogleCalendarUrl({
      planName,
      startDate: primary.bestWindow.start,
      endDate: primary.bestWindow.end,
    });
    window.open(calendarUrl, "_blank");
  };

  const handleShare = () => {
    const shareText = dateRangeDisplay
      ? `Check out our trip dates: ${dateRangeDisplay}`
      : "Check out our trip plan!";
    void share({ title: planName, text: shareText, url: globalThis.location.href });
  };

  const handleOpenAlternatives = () => setOptionsView(OPTIONS_VIEW.ALTERNATIVES);
  const handleOpenShorterWindows = () => setOptionsView(OPTIONS_VIEW.SHORTER_TRIP);

  function handleOptionsOpenChange(isOpen: boolean) {
    if (!isOpen) setOptionsView(null);
  }

  return (
    <>
      <Card
        variant="action"
        className={cn(
          "h-full gap-3 p-4 sm:p-5 lg:[@media(max-height:44rem)]:gap-2 lg:[@media(max-height:44rem)]:p-4",
          className,
        )}
      >
        <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 p-0 text-center lg:[@media(max-height:44rem)]:gap-2">
          <RecommendationHeading
            headline={primary.headline}
            icon={StatusIcon}
            styles={statusStyles}
          />
          {dateRangeDisplay && (
            <div className="space-y-1">
              <p className="text-text-secondary text-sm">{RECOMMENDATION_COPY.datesLabel}</p>
              <h3 className="text-foreground text-3xl font-black tracking-tight sm:text-4xl">
                {dateRangeDisplay}
              </h3>
            </div>
          )}

          {availabilityText && (
            <AvailabilitySection
              icon={StatusIcon}
              iconColor={statusStyles.iconColor}
              text={availabilityText}
            />
          )}

          {showAdviceBox && (
            <div className="w-full max-w-lg space-y-3 lg:[@media(max-height:44rem)]:space-y-2">
              <AdviceBox
                adviceText={primary.advice}
                hasAlternatives={hasAlternatives}
                onSeeAlternatives={handleOpenAlternatives}
              />
              {!shorterTripSuggestion && <AlternativeWindowsList windows={alternativeWindows} />}
            </div>
          )}

          {showShorterTripWindows && (
            <ShorterTripWindows
              suggestion={shorterTripSuggestion}
              onSeeAll={handleOpenShorterWindows}
            />
          )}
        </CardContent>

        <CardFooter className="shrink-0 justify-center p-0">
          <RecommendationActions
            actionMode={actionMode}
            shorterTripDuration={shorterTripSuggestion?.duration}
            personalizedCTALabel={personalizedCTA?.label}
            isCreator={isCreator}
            onEditDuration={onEditDuration}
            onEditAvailability={onEditAvailability}
            onEditPlan={onEditPlan}
            onShare={handleShare}
            onAddToCalendar={handleAddToCalendar}
          />
        </CardFooter>
      </Card>

      <AlternativeSuggestionsModal
        open={optionsView !== null}
        onOpenChange={handleOptionsOpenChange}
        alternatives={dialogWindows ?? alternativeWindows}
      />
    </>
  );
}

function RecommendationHeading({
  headline,
  icon: Icon,
  styles,
}: {
  headline: string;
  icon: React.ElementType;
  styles: { bgColor: string; iconColor: string };
}) {
  const badgeClassName = cn(
    "flex size-10 shrink-0 items-center justify-center rounded-full",
    styles.bgColor,
  );
  const iconClassName = cn("size-5", styles.iconColor);

  return (
    <div className="flex items-center justify-center gap-3">
      <div className={badgeClassName}>
        <Icon className={iconClassName} />
      </div>
      <h2 className="text-foreground text-xl leading-tight font-bold sm:text-2xl">{headline}</h2>
    </div>
  );
}

const PRIMARY_BUTTON_CLASS = "min-h-11 px-3 py-2.5 text-base whitespace-normal";
const OUTLINE_BUTTON_CLASS =
  "w-full min-h-11 h-auto gap-1 border-border hover:border-primary hover:text-primary font-semibold px-2 py-2";

interface RecommendationActionsProps {
  actionMode: ActionMode;
  shorterTripDuration: number | undefined;
  personalizedCTALabel: string | undefined;
  isCreator: boolean;
  onEditDuration: (() => void) | undefined;
  onEditAvailability: () => void;
  onEditPlan: () => void;
  onShare: () => void;
  onAddToCalendar: () => void;
}

function RecommendationActions({
  actionMode,
  shorterTripDuration,
  personalizedCTALabel,
  isCreator,
  onEditDuration,
  onEditAvailability,
  onEditPlan,
  onShare,
  onAddToCalendar,
}: RecommendationActionsProps) {
  return (
    <div className="flex w-full max-w-lg flex-col gap-2 pt-1">
      {actionMode === ACTION_MODE.DURATION_EDIT && shorterTripDuration && onEditDuration && (
        <DurationEditActions
          duration={shorterTripDuration}
          onEditDuration={onEditDuration}
          onEditAvailability={onEditAvailability}
        />
      )}

      {actionMode === ACTION_MODE.PERFECT_MATCH && (
        <PerfectMatchActions
          onCheckFlights={handleCheckFlights}
          onAddToCalendar={onAddToCalendar}
          onShare={onShare}
        />
      )}

      {actionMode === ACTION_MODE.ADD_DATES && (
        <AddDatesActions
          onEditAvailability={onEditAvailability}
          onShare={onShare}
        />
      )}

      {actionMode === ACTION_MODE.BLOCKER_CTA && personalizedCTALabel && (
        <BlockerActions
          label={personalizedCTALabel}
          isCreator={isCreator}
          onEditAvailability={onEditAvailability}
          onEditPlan={onEditPlan}
          onShare={onShare}
        />
      )}

      {actionMode === ACTION_MODE.GENERIC_EDIT && (
        <GenericEditActions
          isCreator={isCreator}
          onEditAvailability={onEditAvailability}
          onEditPlan={onEditPlan}
          onShare={onShare}
        />
      )}
    </div>
  );
}

interface AvailabilitySectionProps {
  icon: React.ElementType;
  iconColor: string;
  text: string;
}

function AvailabilitySection({ icon: Icon, iconColor, text }: AvailabilitySectionProps) {
  return (
    <div className="border-border flex w-full max-w-lg items-center justify-center gap-2 border-y py-2">
      <Icon className={cn("size-4 shrink-0", iconColor)} />
      <span className="text-foreground text-sm font-semibold">{text}</span>
    </div>
  );
}

interface AdviceBoxProps {
  adviceText: string;
  hasAlternatives: boolean;
  onSeeAlternatives: () => void;
}

function AdviceBox({ adviceText, hasAlternatives, onSeeAlternatives }: AdviceBoxProps) {
  return (
    <div className="bg-surface-darker w-full max-w-lg rounded-lg p-3 text-left">
      <p className="text-foreground text-sm wrap-anywhere">{adviceText}</p>
      {hasAlternatives && (
        <Button
          variant="link"
          onClick={onSeeAlternatives}
          className="text-primary mt-2 h-auto p-0 font-medium"
        >
          See Alternatives →
        </Button>
      )}
    </div>
  );
}

function AlternativeWindowsList({ windows }: { windows: AlternativeWindow[] }) {
  if (windows.length === 0) return null;

  const formattedWindows = windows
    .map(window => `${formatDateRangeDisplay(window.start, window.end)} (${window.percentage}%)`)
    .join(", ");

  return (
    <div className="text-text-secondary text-sm">
      <span className="font-medium">Other options: </span>
      {formattedWindows}
    </div>
  );
}

function ShorterTripWindows({
  suggestion,
  onSeeAll,
}: {
  suggestion: ShorterTripSuggestion;
  onSeeAll: () => void;
}) {
  const hasMoreWindows = suggestion.windows.length > SHORTER_WINDOW_PREVIEW_COUNT;

  if (hasMoreWindows) {
    return (
      <Button
        variant="link"
        onClick={onSeeAll}
        className="h-auto p-0"
      >
        {RECOMMENDATION_COPY.allShorterWindows}
      </Button>
    );
  }

  return (
    <div className="w-full max-w-lg space-y-1">
      <p className="text-text-secondary text-sm">Perfect {suggestion.duration}-day windows:</p>
      <AlternativeWindowsList windows={suggestion.windows} />
    </div>
  );
}

interface DurationEditActionsProps {
  duration: number;
  onEditDuration: () => void;
  onEditAvailability: () => void;
}

function DurationEditActions({
  duration,
  onEditDuration,
  onEditAvailability,
}: DurationEditActionsProps) {
  return (
    <>
      <Button
        onClick={onEditDuration}
        size="cta"
        className={PRIMARY_BUTTON_CLASS}
      >
        Change to {duration} Days
        <Pencil className="ml-2 h-5 w-5" />
      </Button>
      <Button
        onClick={onEditAvailability}
        variant="outline"
        size="lg"
        className={OUTLINE_BUTTON_CLASS}
      >
        Edit Availability
      </Button>
    </>
  );
}

interface PerfectMatchActionsProps {
  onCheckFlights: () => void;
  onAddToCalendar: () => void;
  onShare: () => void;
}

function PerfectMatchActions({
  onCheckFlights,
  onAddToCalendar,
  onShare,
}: PerfectMatchActionsProps) {
  return (
    <>
      <Button
        onClick={onCheckFlights}
        size="cta"
        className={PRIMARY_BUTTON_CLASS}
      >
        Check Flights
        <Plane className="ml-2 h-5 w-5" />
      </Button>
      <div className="grid grid-cols-2 gap-2">
        <Button
          onClick={onAddToCalendar}
          variant="outline"
          size="lg"
          className={OUTLINE_BUTTON_CLASS}
        >
          <Calendar className="size-4" />
          Add to Cal
        </Button>
        <Button
          onClick={onShare}
          variant="outline"
          size="lg"
          className={OUTLINE_BUTTON_CLASS}
        >
          <Share2 className="size-4" />
          Share
        </Button>
      </div>
    </>
  );
}

function AddDatesActions({
  onEditAvailability,
  onShare,
}: {
  onEditAvailability: () => void;
  onShare: () => void;
}) {
  return (
    <>
      <Button
        onClick={onEditAvailability}
        size="cta"
        className={PRIMARY_BUTTON_CLASS}
      >
        Add Dates
        <UserPlus className="ml-2 h-5 w-5" />
      </Button>
      <Button
        onClick={onShare}
        variant="outline"
        size="lg"
        className={OUTLINE_BUTTON_CLASS}
      >
        <Share2 className="mr-2 h-4 w-4" />
        Share
      </Button>
    </>
  );
}

interface SecondaryActionButtonProps {
  isCreator: boolean;
  onEditPlan: () => void;
  onShare: () => void;
}

function SecondaryActionButton({ isCreator, onEditPlan, onShare }: SecondaryActionButtonProps) {
  if (isCreator) {
    return (
      <Button
        onClick={onEditPlan}
        variant="outline"
        size="lg"
        className={OUTLINE_BUTTON_CLASS}
      >
        Edit Plan
      </Button>
    );
  }

  return (
    <Button
      onClick={onShare}
      variant="outline"
      size="lg"
      className={OUTLINE_BUTTON_CLASS}
    >
      <Share2 className="mr-2 h-4 w-4" />
      Share
    </Button>
  );
}

interface BlockerActionsProps {
  label: string;
  isCreator: boolean;
  onEditAvailability: () => void;
  onEditPlan: () => void;
  onShare: () => void;
}

function BlockerActions({
  label,
  isCreator,
  onEditAvailability,
  onEditPlan,
  onShare,
}: BlockerActionsProps) {
  return (
    <>
      <Button
        onClick={onEditAvailability}
        size="cta"
        className={PRIMARY_BUTTON_CLASS}
      >
        {label}
        <Pencil className="ml-2 h-5 w-5" />
      </Button>
      <SecondaryActionButton
        isCreator={isCreator}
        onEditPlan={onEditPlan}
        onShare={onShare}
      />
    </>
  );
}

interface GenericEditActionsProps {
  isCreator: boolean;
  onEditAvailability: () => void;
  onEditPlan: () => void;
  onShare: () => void;
}

function GenericEditActions({
  isCreator,
  onEditAvailability,
  onEditPlan,
  onShare,
}: GenericEditActionsProps) {
  return (
    <>
      <Button
        onClick={onEditAvailability}
        size="cta"
        className={PRIMARY_BUTTON_CLASS}
      >
        Edit Availability
        <Pencil className="ml-2 h-5 w-5" />
      </Button>
      <SecondaryActionButton
        isCreator={isCreator}
        onEditPlan={onEditPlan}
        onShare={onShare}
      />
    </>
  );
}

function handleCheckFlights() {
  window.open("https://www.google.com/travel/flights", "_blank", "noopener,noreferrer");
}

function getShorterTripSuggestion(recommendation: Recommendation): ShorterTripSuggestion | null {
  if (recommendation.kind !== RECOMMENDATION_KIND.SHORTER_TRIP) {
    return null;
  }
  return recommendation.suggestion;
}

function deriveActionMode({
  primary,
  hasResponded,
  hasEditDurationCallback,
  personalizedCTA,
}: {
  primary: Recommendation;
  hasResponded: boolean;
  hasEditDurationCallback: boolean;
  personalizedCTA: PersonalizedCTA | null;
}): ActionMode {
  const isShorterTrip = primary.kind === RECOMMENDATION_KIND.SHORTER_TRIP;
  const isPerfect = primary.kind === RECOMMENDATION_KIND.PERFECT_MATCH;

  if (isShorterTrip && hasEditDurationCallback) {
    return ACTION_MODE.DURATION_EDIT;
  }
  if (isPerfect && hasResponded) {
    return ACTION_MODE.PERFECT_MATCH;
  }
  if (!hasResponded && !isShorterTrip) {
    return ACTION_MODE.ADD_DATES;
  }
  if (hasResponded && personalizedCTA) {
    return ACTION_MODE.BLOCKER_CTA;
  }
  return ACTION_MODE.GENERIC_EDIT;
}
