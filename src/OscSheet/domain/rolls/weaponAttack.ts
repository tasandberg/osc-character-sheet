import type { AttackKind, AttackType, OSEActor, OseWeapon } from "@domain/types";

export type WeaponAttack = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rollData: { item: any; actor: OSEActor; roll: { save?: string; target: unknown } };
  type: AttackType;
};

/** Mirrors OseItem#rollWeapon's rollData, minus its melee/missile dialog — the
 *  sheet's mode switch has already chosen the range. Non-characters roll "attack". */
export function buildWeaponAttack(
  actor: OSEActor,
  weapon: OseWeapon,
  kind: AttackKind,
): WeaponAttack {
  return {
    rollData: {
      item: weapon._source,
      actor,
      roll: { save: weapon.system.save, target: null },
    },
    type: (actor as { type?: string }).type === "character" ? kind : "attack",
  };
}

export const UNARMED_WEAPON_ID = "unarmed";

export function unarmedWeapon(): OseWeapon {
  const data = {
    _id: UNARMED_WEAPON_ID,
    name: "Unarmed",
    img: "icons/skills/melee/unarmed-punch-fist-white.webp",
    type: "weapon",
    system: {
      equipped: true,
      melee: true,
      missile: false,
      damage: "1d2",
      bonus: 0,
      qualities: [],
      save: undefined,
    },
  };
  return { ...data, _source: data } as unknown as OseWeapon;
}
