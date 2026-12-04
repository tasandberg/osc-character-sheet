import { useId } from "react";
import type { AbilityVM } from "@domain/vm-types";
import { HoverPop } from "@ui/HoverPop";
import { Button } from "@ui/Button";
import { contributionAmount } from "@features/scores/scoreBreakdown";
import type { ActivateEvent } from "@ui/rollable";

type Props = {
  abilities: AbilityVM[];
  onRoll?: (key: string, event: ActivateEvent) => void;
  onOpen?: (key: string) => void;
};

const VALUE = "vm-plaque-value tw:cursor-default";

const LINK_HOVER =
  "tw:hover:text-[var(--osc-link-hover,var(--gold))] tw:focus-visible:text-[var(--osc-link-hover,var(--gold))]";

const VALUE_BUTTON = `vm-plaque-value ${LINK_HOVER}`;

const MOD = `vm-plaque-mod ${LINK_HOVER}`;

function AbilityCell({
  ability,
  onRoll,
  onOpen,
}: {
  ability: AbilityVM;
  onRoll?: (key: string, event: ActivateEvent) => void;
  onOpen?: (key: string) => void;
}) {
  const popId = useId();
  const derivation = ability.breakdown?.contributions ?? [];
  const name = game.i18n.localize(ability.nameKey);
  const rollLabel = `Roll ${name} check`;
  return (
    <div className="vm-plaque">
      {onRoll ? (
        <Button
          variant="stamp"
          size="xs"
          title={rollLabel}
          aria-label={rollLabel}
          data-testid={`ability-${ability.key}`}
          onClick={(event) => onRoll(ability.key, event)}
        >
          {ability.label}
        </Button>
      ) : (
        <span className="vm-key" data-testid={`ability-${ability.key}`}>
          {ability.label}
        </span>
      )}
      {onOpen ? (
        <button
          type="button"
          className={VALUE_BUTTON}
          aria-label={`${name} breakdown`}
          onClick={() => onOpen(ability.key)}
        >
          {ability.value}
        </button>
      ) : (
        <span className={VALUE}>{ability.value}</span>
      )}
      <span className="tw:flex">
        <button
          type="button"
          className={MOD}
          aria-label={`${name} ${ability.modLabel}`}
          aria-describedby={popId}
        >
          {ability.modLabel}
        </button>
        <HoverPop
          id={popId}
          align="center"
          anchorSelector=".vm-plaque"
          className="vm-pop-grid tw:min-w-[170px]"
        >
          <span className="vm-pop-head">
            {name} {ability.value}
          </span>
          {derivation.length > 0 && (
            <>
              <span className="vm-pop-key">
                {game.i18n.localize("OSC.scores.Base")}
              </span>
              <span className="vm-pop-value">{ability.breakdown?.base}</span>
              {derivation.map((c) => (
                <span key={c.id} className="tw:contents">
                  <span className="vm-pop-key">{c.name}</span>
                  <span className="vm-pop-value">{contributionAmount(c)}</span>
                </span>
              ))}
              <span className="vm-pop-rule" aria-hidden="true" />
            </>
          )}
          {ability.details.map((d) => (
            <span key={d.labelKey} className="tw:contents">
              <span className="vm-pop-key">
                {game.i18n.localize(d.labelKey)}
              </span>
              <span className="vm-pop-value">
                {d.localizeValue ? game.i18n.localize(d.value) : d.value}
              </span>
            </span>
          ))}
        </HoverPop>
      </span>
    </div>
  );
}

export function AbilityPlaques({ abilities, onRoll, onOpen }: Props) {
  return (
    <section aria-label="Ability scores" className="osc-section">
      <div className="osc-abilities">
        {abilities.map((a) => (
          <AbilityCell
            key={a.key}
            ability={a}
            onRoll={onRoll}
            onOpen={onOpen}
          />
        ))}
      </div>
    </section>
  );
}
