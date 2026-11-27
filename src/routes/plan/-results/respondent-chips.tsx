import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

import { getDisplayName, getRespondentStatus, STATUS_DISPLAY } from "./respondent-status-utils";
import type { RespondentStatus } from "./respondent-status-utils";
import { useResultsActions, useResultsValue } from "./results-context";
import type { Respondent } from "./results-context";
import { UserAvatar } from "./user-avatar";

interface RespondentChipsProps {
  className?: string;
}

interface RespondentChipProps {
  respondent: Respondent;
  status: RespondentStatus;
  isSelected: boolean;
  onClick: () => void;
}

export function RespondentChips({ className }: RespondentChipsProps) {
  const { respondents, bestWindow, selectedRespondentId, plan } = useResultsValue();
  const { onRespondentClick } = useResultsActions();

  const selectedRespondent = respondents.find(respondent => respondent.id === selectedRespondentId);
  const selectedDisplayName = selectedRespondent && getDisplayName(selectedRespondent);
  const hasSelection = Boolean(selectedRespondentId);

  const handleChipClick = (respondentId: string) => {
    if (selectedRespondentId === respondentId) {
      onRespondentClick(null);
      return;
    }
    onRespondentClick(respondentId);
  };

  return (
    <div
      className={cn("flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4", className)}
    >
      <ChipsHeader
        respondentCount={respondents.length}
        selectedName={selectedDisplayName}
        hasSelection={hasSelection}
        onClear={() => onRespondentClick(null)}
      />

      <div className="scrollbar-hide flex min-w-0 gap-2 overflow-x-auto px-1 py-1">
        {respondents.map(respondent => {
          const status = getRespondentStatus({
            respondent,
            bestWindow,
            startRange: plan.startRange,
            endRange: plan.endRange,
            requiredDays: plan.numDays,
          });
          const isSelected = selectedRespondentId === respondent.id;

          return (
            <RespondentChip
              key={respondent.id}
              respondent={respondent}
              status={status}
              isSelected={isSelected}
              onClick={() => handleChipClick(respondent.id)}
            />
          );
        })}
      </div>
    </div>
  );
}

interface ChipsHeaderProps {
  respondentCount: number;
  selectedName: string | undefined;
  hasSelection: boolean;
  onClear: () => void;
}

function ChipsHeader({ respondentCount, selectedName, hasSelection, onClear }: ChipsHeaderProps) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-2">
      <div className="flex min-w-0 flex-col">
        <span className="text-foreground text-xs font-semibold tracking-wider whitespace-nowrap uppercase">
          Respondents ({respondentCount})
        </span>
        <FilterStatus selectedName={selectedName} />
      </div>
      {hasSelection && (
        <Button
          variant="outline"
          size="sm"
          onClick={onClear}
          className="border-border hover:border-primary hover:text-primary h-7 rounded-full px-2 text-xs hover:scale-100 hover:bg-transparent"
        >
          Clear
        </Button>
      )}
    </div>
  );
}

function FilterStatus({ selectedName }: { selectedName: string | undefined }) {
  if (!selectedName) {
    return <span className="text-text-secondary text-sm">Select a person to filter</span>;
  }

  return (
    <span className="text-text-secondary max-w-48 truncate text-sm">
      Viewing: <span className="text-primary font-medium">{selectedName}</span>
    </span>
  );
}

function RespondentChip({ respondent, status, isSelected, onClick }: RespondentChipProps) {
  const { respondentColorMap } = useResultsValue();
  const { StatusIcon, iconClass } = STATUS_DISPLAY[status];
  const displayName = getDisplayName(respondent);
  const colorHex = respondentColorMap[respondent.id]?.hex;

  const chipClassName = cn(
    "flex items-center gap-2 px-3 py-2 h-auto rounded-full flex-shrink-0",
    "bg-surface-dark hover:bg-surface-dark hover:scale-100",
    isSelected && "ring-2 ring-primary bg-primary/20",
    !isSelected && respondent.isCurrentUser && "border-primary",
    !isSelected && !respondent.isCurrentUser && "border-border",
  );

  return (
    <Button
      variant="outline"
      onClick={onClick}
      className={chipClassName}
    >
      <UserAvatar
        name={respondent.name}
        colorHex={colorHex}
        className="size-6"
      />
      <span className="text-sm font-medium whitespace-nowrap text-white">{displayName}</span>
      <StatusIcon className={cn("h-4 w-4", iconClass)} />
    </Button>
  );
}
