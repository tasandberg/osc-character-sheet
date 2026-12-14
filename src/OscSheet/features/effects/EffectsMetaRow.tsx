import { MetaRow } from "@features/actions/MetaRow";
import { effectsLabel } from "./effects";

export function EffectsMetaRow({
  count,
  onOpen,
}: {
  count: number;
  onOpen: () => void;
}) {
  const label = effectsLabel("OSE.category.effects");
  return (
    <MetaRow label={label} onLabelClick={onOpen}>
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
    </MetaRow>
  );
}
