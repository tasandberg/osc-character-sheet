import { computeAttack, type AttackSettings } from "@domain/attackMath";
import { ammoSupply, requiredAmmo, type AmmoItem } from "@domain/ammo";
import { formatMod } from "@domain/format";
import { unarmedWeapon } from "@domain/rolls/weaponAttack";
import type { OSEActor, OseWeapon } from "@domain/types";
import type { AttackVM, AttackMode, RollSpec } from "@domain/vm-types";

/** OSE's world settings for attack maths. Safe in non-Foundry tests (both default off). */
export function readAttackSettings(): AttackSettings {
  const read = (key: string) => {
    try {
      const settings = game.settings as { get(ns: string, key: string): unknown };
      return !!settings.get(game.system.id, key);
    } catch {
      return false;
    }
  };
  return {
    ascendingAC: read("ascendingAC"),
    ignoreAttackBonusOnDamageRoll: read("ignoreAttackBonusOnDamageRoll"),
  };
}

/** Helper text for the Attacks heading: the attack bonus in ascending-AC worlds
 *  (omitted at +0), otherwise the actor's THAC0. */
export function selectAttackHint(
  actor: OSEActor,
  settings: AttackSettings = readAttackSettings(),
): { label: string; value: string } | undefined {
  const thac0 = actor.system.thac0 as OSEActor["system"]["thac0"] | undefined;
  if (!thac0) return undefined;
  if (!settings.ascendingAC) return { label: "THAC0", value: String(thac0.value) };
  return thac0.bba ? { label: "Attack Bonus", value: formatMod(thac0.bba) } : undefined;
}

/** Equipped weapons → one row each. A melee+missile weapon carries both modes
 *  (melee first) so the row can toggle between them. */
export function selectAttacks(
  actor: OSEActor,
  {
    settings = readAttackSettings(),
    ammoItems,
  }: { settings?: AttackSettings; ammoItems?: readonly AmmoItem[] } = {},
): AttackVM[] {
  const rows = weaponAttacks(actor, settings, actor.system.weapons, ammoItems);
  if (rows.length > 0) return rows;
  return weaponAttacks(actor, settings, [unarmedWeapon()]).map((row) => ({
    ...row,
    synthetic: true,
  }));
}

function weaponAttacks(
  actor: OSEActor,
  settings: AttackSettings,
  weapons: OseWeapon[],
  ammoItems?: readonly AmmoItem[],
): AttackVM[] {
  const { scores, thac0, config, damage } = actor.system;
  const out: AttackVM[] = [];
  for (const w of weapons) {
    if (!w.system.equipped) continue;
    // Dedupe by label, drop Melee/Missile (shown as the kind tag), keep the OSE icon.
    const seen = new Set<string>();
    const qualities: { label: string; icon: string }[] = [];
    for (const q of w.system.qualities ?? []) {
      if (q.label === "Melee" || q.label === "Missile" || seen.has(q.label)) continue;
      seen.add(q.label);
      qualities.push({ label: q.label, icon: q.icon ?? "" });
    }
    const make = (kind: "melee" | "missile"): AttackMode => {
      const math = computeAttack(
        {
          kind,
          die: w.system.damage,
          weaponBonus: w.system.bonus ?? 0,
          strMod: scores.str.mod,
          dexMod: scores.dex.mod,
          thac0,
          ignoreBonusDamage: !!config?.ignoreBonusDamage,
          damageMod: damage?.mod,
        },
        settings,
      );
      const tail = kind === "missile" ? " (ranged)" : "";
      const hit: RollSpec = {
        label: math.hit.label,
        formula: math.hit.formula,
        flavor: `${actor.name} attacks with ${w.name}${tail}`,
        kind: "hit",
        weapon: w.name as string,
        weaponId: w._id as string,
        img: w.img as string,
        terms: math.hit.terms,
      };
      const dmg: RollSpec = {
        label: math.dmg.label,
        formula: math.dmg.formula,
        flavor: `${actor.name} deals damage with ${w.name}${tail}`,
        kind: "damage",
        weapon: w.name as string,
        img: w.img as string,
        terms: math.dmg.terms,
      };
      return {
        kind,
        kindLabel: kind === "melee" ? "Melee" : "Missile",
        hit,
        // Hit shows just the always-signed modifier (the d20 is implied by the icon).
        hitDisplay: math.hit.display,
        hitTip: math.hit.tip,
        dmg,
        dmgDisplay: math.dmg.display,
        dmgDie:
          math.dmg.terms
            .filter((t) => t.label === "die")
            .map((t) => t.value)
            .join("+") || math.dmg.display,
        dmgModDisplay: formatMod(math.dmg.total),
        dmgTip: math.dmg.tip,
      };
    };
    const modes: AttackMode[] = [];
    if (w.system.melee) modes.push(make("melee"));
    if (w.system.missile) modes.push(make("missile"));
    if (modes.length === 0) continue;
    const ammoKind = ammoItems && requiredAmmo(w);
    out.push({
      id: w._id as string,
      itemId: w._id as string,
      name: w.name as string,
      img: w.img,
      modes,
      qualities,
      ...(ammoKind && { ammo: ammoSupply(ammoItems, ammoKind) }),
    });
  }
  return out;
}
