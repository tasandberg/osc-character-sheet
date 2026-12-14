import type { ReactNode } from "react";
import { LeaderRow } from "@ui/LeaderRow";
import { RollLabel } from "@ui/RollLabel";

export function MetaRow({
  label,
  onLabelClick,
  children,
}: {
  label: ReactNode;
  onLabelClick?: () => void;
  children: ReactNode;
}) {
  return (
    <div className="tw:min-w-0">
      <LeaderRow
        label={
          onLabelClick ? (
            <RollLabel
              className="vm-key u-text-mute"
              glyph={false}
              tabIndex={-1}
              aria-hidden="true"
              onRoll={onLabelClick}
            >
              {label}
            </RollLabel>
          ) : (
            <span className="vm-key u-text-mute">{label}</span>
          )
        }
        valueClassName="tw:text-(length:--fs-xs) u-text-dim"
      >
        {children}
      </LeaderRow>
    </div>
  );
}
