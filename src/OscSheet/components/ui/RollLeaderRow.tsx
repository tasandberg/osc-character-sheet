import type { MouseEvent, ReactNode } from "react";
import { LeaderRow } from "./LeaderRow";
import { RollDieButton } from "./RollDieButton";

export function RollLeaderRow({
  label,
  prefix,
  onRoll,
  compact,
  children,
}: {
  label: string;
  prefix?: ReactNode;
  onRoll?: (event: MouseEvent<HTMLButtonElement>) => void;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <LeaderRow
      compact={compact}
      label={
        <>
          {prefix}
          <span className="vm-key">{label}</span>
        </>
      }
    >
      {children}
      {onRoll && <RollDieButton label={label} onRoll={onRoll} />}
    </LeaderRow>
  );
}
