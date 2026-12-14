import { LeaderRow } from "@ui/LeaderRow";
import { RollLabel } from "@ui/RollLabel";
import { effectsLabel } from "./effects";

export function EffectsLeaderRow({
  count,
  onOpen,
  compact,
}: {
  count: number;
  onOpen: () => void;
  compact?: boolean;
}) {
  const label = effectsLabel("OSE.category.effects");
  return (
    <LeaderRow
      compact={compact}
      label={
        <RollLabel
          className="vm-key"
          glyph={false}
          tabIndex={-1}
          aria-hidden="true"
          onRoll={onOpen}
        >
          {label}
        </RollLabel>
      }
    >
      <span data-testid="effect-count">{count}</span>
      <button
        type="button"
        className="osc-roll-die"
        aria-label={label}
        title={`View ${label}`}
        onClick={onOpen}
      >
        <i className="fa-solid fa-eye roll-label-die" aria-hidden="true" />
      </button>
    </LeaderRow>
  );
}
