import { MetaRow } from "@features/actions/MetaRow";
import { effectsLabel } from "./effects";

type Props = { count: number; onOpen: () => void };

export function EffectsCount({ count, onOpen }: Props) {
  const label = effectsLabel("OSE.category.effects");
  return (
    <>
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
    </>
  );
}

export function EffectsMetaRow({ count, onOpen }: Props) {
  return (
    <MetaRow label={effectsLabel("OSE.category.effects")} onLabelClick={onOpen}>
      <EffectsCount count={count} onOpen={onOpen} />
    </MetaRow>
  );
}
