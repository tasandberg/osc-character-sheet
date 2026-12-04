import { useState, type MouseEvent } from "react";
import type { AttackKind, OSEActor, OSESave, OseItem } from "@domain/types";
import { skipRollDialog } from "@domain/rolls/skipRollDialog";
import {
  UNARMED_WEAPON_ID,
  buildWeaponAttack,
  unarmedWeapon,
} from "@domain/rolls/weaponAttack";
import type { RollSpec } from "@domain/vm-types";
import { selectAbilities } from "@features/actions/abilities";
import { selectAttackHint, selectAttacks } from "@features/actions/attacks";
import { selectSaves } from "@features/actions/saves";
import {
  selectExploration,
  rollExploration,
} from "@features/actions/exploration";
import { postRollCard } from "@domain/chat/attackCard";
import { buildItemMacroDragData } from "@features/inventory/dragToMacro";
import { AbilityPlaques } from "@features/actions/AbilityPlaques";
import { InitiativeButton } from "@features/actions/InitiativeButton";
import { individualInitiative } from "@domain/initiative";
import { AttacksTable } from "@features/actions/AttacksTable";
import {
  clearUserTarget,
  selectAttackTargets,
  targetToken,
  useUserTarget,
} from "@features/actions/attackTargets";
import { useHonestAmmunition, useSetting } from "@src/OscSheet/settings";
import { findEquippedAmmo, requiredAmmo } from "@domain/ammo";
import { useInventoryActions } from "@features/inventory/useInventoryActions";
import { useToast } from "@ui/toastContext";
import { FavoriteAbilities } from "@features/actions/FavoriteAbilities";
import { selectFavoriteAbilities } from "@features/abilities/features";
import { MemorizedSpells } from "@features/actions/MemorizedSpells";
import { SavesList, ExplorationGrid } from "@features/actions/SavesExploration";
import { SectionTitle } from "@ui/SectionTitle";
import type { ActivateEvent } from "@ui/rollable";
import { useOscSheetContext } from "@app/context";
import SavesModTag from "@src/OscSheet/components/ui/SavesModTag";
import { ScoreDialog } from "@features/scores/ScoreDialog";
import type { ScoreKey } from "@features/scores/scoreBreakdown";

type Props = { actor: OSEActor };

/** Actions tab body — all sections stack (Abilities, Attacks, Spells, and at xs +
 *  md Saves/Exploration). At lg, Saves/Exploration live in the left rail instead,
 *  so they carry .actions-only (hidden at lg — see SheetShell/shell.scss). */
export function ActionsView({ actor }: Props) {
  // Chat-only rolls (ability/save/exploration/hit/dmg post a card, no actor write)
  // stay available even read-only; the composite Attack can write (missile ammo
  // decrement), so it's gated on the global edit permission.
  const { canEdit, items } = useOscSheetContext();
  const honestAmmunition = useHonestAmmunition();
  const { onSetQty } = useInventoryActions();
  const toast = useToast();
  const [openScore, setOpenScore] = useState<ScoreKey | null>(null);
  const promptForTarget = useSetting("promptForTarget");
  const currentTarget = useUserTarget();
  const onAbility = (key: string, event: ActivateEvent) =>
    actor.rollCheck(key, { event });
  // Hit/Damage are custom formula rolls (OSE has no separate hit/damage roll). The
  // Vellum card is target-aware: a hit roll shows HIT/MISS vs the current target's AC,
  // a damage roll offers GMs an apply-damage button. No target → plain card.
  const findWeapon = (itemId: string) =>
    itemId === UNARMED_WEAPON_ID
      ? unarmedWeapon()
      : actor.system.weapons.find((w) => w._id === itemId);
  const tracksAmmo =
    honestAmmunition && (actor as { type?: string }).type === "character";
  const ammoNeeded = (itemId: string) => {
    const weapon = findWeapon(itemId);
    return tracksAmmo && weapon ? requiredAmmo(weapon) : null;
  };
  const takeAmmo = (itemId: string) => {
    const kind = ammoNeeded(itemId);
    if (!kind) return { needed: false as const };
    const ammo = findEquippedAmmo(items, kind);
    if (!ammo)
      toast({
        intent: "warning",
        title: `No ${kind} equipped`,
        message: `Equip ${kind} to attack with ${findWeapon(itemId)?.name}`,
      });
    return { needed: true as const, ammo };
  };
  const spendAmmo = (ammo: OseItem, count: number) => {
    if (count > 0)
      onSetQty(
        ammo._id as string,
        (ammo.system.quantity?.value ?? 0) - count,
      );
  };
  const onRoll = (spec: RollSpec) => {
    const supply =
      spec.kind === "hit" && spec.weaponId
        ? takeAmmo(spec.weaponId)
        : { needed: false as const };
    if (supply.needed && !supply.ammo) return;
    void postRollCard(actor, spec).then(() => {
      if (supply.needed && supply.ammo) spendAmmo(supply.ammo, 1);
    });
  };
  // Straight to OSE's attack roll — the row's mode switch replaces its range dialog.
  const onAttack = async (
    itemId: string,
    kind: AttackKind,
    event: MouseEvent,
  ) => {
    const weapon = findWeapon(itemId);
    if (!weapon) return;
    const { rollData, type } = buildWeaponAttack(actor, weapon, kind);
    const skipDialog = skipRollDialog(event);
    const supply = takeAmmo(itemId);
    if (!supply.needed) {
      actor.targetAttack(rollData, type, { type, skipDialog });
      return;
    }
    if (!supply.ammo) return;
    const targets = [...(game.user?.targets ?? [])];
    let rolled = 0;
    for (const target of targets.length ? targets : [null]) {
      if (target) rollData.roll.target = target;
      const result = await actor.rollAttack(rollData, { type, skipDialog });
      if (result !== false) rolled += 1;
    }
    spendAmmo(supply.ammo, rolled);
  };
  const onOpenWeapon = (itemId: string) =>
    actor.items.get(itemId)?.sheet?.render(true);
  const onSave = (key: OSESave, event: ActivateEvent) =>
    actor.rollSave(key, { event });
  const onExploration = (key: string, event: ActivateEvent) =>
    rollExploration(actor, key, event);
  // Drag a weapon card onto the macro hotbar → OSE's hotbarDrop creates an attack
  // macro, same as dragging the item's inventory row.
  const dragData = (itemId: string) => {
    const item = actor.items.get(itemId) as unknown as OseItem | undefined;
    return item ? buildItemMacroDragData(actor, item) : undefined;
  };

  const attacks = selectAttacks(actor, undefined, tracksAmmo ? items : null);
  const abilities = selectAbilities(actor);
  return (
    <>
      <div className="tw:space-y-8 tw:mb-8">
        <div className="tw:space-y-2">
          <AbilityPlaques
            abilities={abilities}
            onRoll={onAbility}
            onOpen={(key) => setOpenScore(key as ScoreKey)}
          />
          {individualInitiative() && (
            <InitiativeButton
              mod={actor.system.init}
              onRoll={
                canEdit
                  ? () => actor.rollInitiative({ createCombatants: true })
                  : undefined
              }
            />
          )}
        </div>
        <AttacksTable
          attacks={attacks}
          hint={selectAttackHint(actor)}
          onRoll={onRoll}
          onAttack={
            canEdit
              ? (itemId, kind, event) => void onAttack(itemId, kind, event)
              : undefined
          }
          canHit={(itemId) => canEdit || !ammoNeeded(itemId)}
          onOpen={onOpenWeapon}
          dragData={dragData}
          canAttack={canEdit}
          targeting={{
            listTargets: () => selectAttackTargets(actor),
            current: currentTarget,
            onTarget: targetToken,
            onClearTarget: clearUserTarget,
            promptForTarget,
          }}
        />
        <FavoriteAbilities
          features={selectFavoriteAbilities(actor)}
          dragData={dragData}
        />
        <MemorizedSpells actor={actor} />
        {/* Saves/Exploration live in the rail at lg, so these copies hide there. */}
        <section className="u-foundry-lg-display-none">
          <SectionTitle>
            <span className="tw:whitespace-nowrap">Saving Throws</span>
            <span className="vm-sheet-head-hint">Roll d20 ≥ score</span>
            <SavesModTag wisdomAbility={abilities[2]} />
          </SectionTitle>
          <SavesList saves={selectSaves(actor)} onRoll={onSave} />
        </section>
        <section className="u-foundry-lg-display-none">
          <SectionTitle hint="1-in-6">Exploration</SectionTitle>
          <ExplorationGrid
            exploration={selectExploration(actor)}
            onRoll={onExploration}
          />
        </section>
      </div>
      <ScoreDialog scoreKey={openScore} onClose={() => setOpenScore(null)} />
    </>
  );
}
