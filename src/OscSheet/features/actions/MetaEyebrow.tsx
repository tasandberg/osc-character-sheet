import { Fragment } from "react";
import type { EncumbranceVM, LoyaltyVM, MoveBands } from "@domain/vm-types";
import { armorTierLabel } from "@domain/format";
import { EffectsLeaderRow } from "@features/effects/EffectsLeaderRow";
import { LeaderRow } from "@ui/LeaderRow";
import { RollLeaderRow } from "@ui/RollLeaderRow";
import { MoveTooltip } from "@ui/MovePop";
import { HoverTip } from "@ui/HoverTip";
import { RollDieButton } from "@ui/RollDieButton";
import { InlineEditValue } from "@ui/InlineEditValue";
import type { ActivateEvent } from "@ui/rollable";

type Props = {
  moveBands: MoveBands;
  hitDice?: string;
  hitDiceParts?: { name: string; hd: string }[];
  onRollHitDice?: (event: ActivateEvent) => void;
  encumbrance?: EncumbranceVM;
  retainer?: LoyaltyVM | null;
  onRollLoyalty?: (event: ActivateEvent) => void;
  onOpenEffects?: () => void;
  effectCount?: number;
  onSetWage?: (wage: string) => void;
};

export function MetaEyebrow({
  moveBands,
  hitDice,
  hitDiceParts,
  onRollHitDice,
  encumbrance,
  retainer,
  onRollLoyalty,
  onOpenEffects,
  effectCount = 0,
  onSetWage,
}: Props) {
  const enc = encumbrance?.enabled ? encumbrance : undefined;
  return (
    <section
      aria-label="Statistics"
      className="u-flex u-wrap u-justify-between u-gap-x-4 tw:@twopane/sheet:flex-col"
    >
      <LeaderRow
        compact
        label={
          <span className="vm-key">
            <span className="tw:@max-[640px]/sheet:hidden">Movement</span>
            <span className="tw:hidden tw:@max-[640px]/sheet:inline">Move</span>
          </span>
        }
      >
        <span tabIndex={0} className="tw:relative tw:cursor-default">
          <span className="tw:@max-md/app:hidden">
            {moveBands.explore}'({moveBands.encounter}')
          </span>
          <span className="tw:hidden tw:@max-md/app:inline">
            {moveBands.explore}ft
          </span>
          <MoveTooltip
            bands={moveBands}
            tier={enc?.tier}
            status={enc?.status}
            armor={enc?.armorTier ? armorTierLabel(enc.armorTier) : undefined}
          />
        </span>
      </LeaderRow>
      {hitDice !== undefined && (
        <LeaderRow compact label={<span className="vm-key">HD</span>}>
          {hitDiceParts
            ? hitDiceParts.map((part, i) => (
                <Fragment key={part.name}>
                  {i > 0 && " / "}
                  <span
                    tabIndex={0}
                    aria-label={`${part.name}: ${part.hd}`}
                    className="tw:relative tw:cursor-default"
                  >
                    {part.hd}
                    <HoverTip>{part.name}</HoverTip>
                  </span>
                </Fragment>
              ))
            : hitDice || "—"}
          {hitDice && onRollHitDice && (
            <RollDieButton label="Hit Dice" onRoll={onRollHitDice} />
          )}
        </LeaderRow>
      )}
      {onOpenEffects && (
        <EffectsLeaderRow compact count={effectCount} onOpen={onOpenEffects} />
      )}
      {retainer && (
        <RollLeaderRow
          compact
          label="Loyalty"
          onRoll={
            retainer.value != null && onRollLoyalty ? onRollLoyalty : undefined
          }
        >
          <span data-testid="loyalty">{retainer.value ?? "—"}</span>
        </RollLeaderRow>
      )}
      {retainer && (
        <LeaderRow compact label={<span className="vm-key">Wage</span>}>
          <span data-testid="wage">
            <InlineEditValue
              label="Wage"
              value={retainer.wage}
              placeholder="—"
              onCommit={onSetWage}
            />
          </span>
        </LeaderRow>
      )}
    </section>
  );
}
