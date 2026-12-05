export type AmmoKind = "arrows" | "bolts";

type AmmoWeapon = { name?: string | null; system: { missile?: boolean } };

export type AmmoItem = {
  _id?: string | null;
  name?: string | null;
  type: string;
  system: {
    equipped?: boolean;
    treasure?: boolean;
    containerId?: string;
    quantity?: { value?: number };
  };
};

const AMMO_NAME: Record<AmmoKind, RegExp> = {
  arrows: /\barrows?\b/i,
  bolts: /\b(bolts?|quarrels?)\b/i,
};

export function requiredAmmo(weapon: AmmoWeapon): AmmoKind | null {
  if (!weapon.system.missile) return null;
  const name = weapon.name ?? "";
  if (/crossbow/i.test(name)) return "bolts";
  if (/bow\b/i.test(name)) return "arrows";
  return null;
}

export function findEquippedAmmo<T extends AmmoItem>(
  items: readonly T[],
  kind: AmmoKind,
): T | null {
  return (
    items.find(
      (item) =>
        item.type === "item" &&
        !item.system.treasure &&
        !item.system.containerId &&
        !!item.system.equipped &&
        (item.system.quantity?.value ?? 0) > 0 &&
        AMMO_NAME[kind].test(item.name ?? ""),
    ) ?? null
  );
}

export type AmmoSupply = {
  kind: AmmoKind;
  itemId: string | null;
  count: number;
  label: string;
};

export const noAmmoLabel = (kind: AmmoKind) => `No ${kind} equipped`;

export function ammoSupply(
  items: readonly AmmoItem[],
  kind: AmmoKind,
): AmmoSupply {
  const item = findEquippedAmmo(items, kind);
  const count = item?.system.quantity?.value ?? 0;
  if (!item || count <= 0)
    return { kind, itemId: null, count: 0, label: noAmmoLabel(kind) };
  const noun = count === 1 ? kind.slice(0, -1) : kind;
  return {
    kind,
    itemId: item._id ?? null,
    count,
    label: `${count} ${noun} left`,
  };
}
