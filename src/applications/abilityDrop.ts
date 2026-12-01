import {
  grantFor,
  NO_GROUP,
  type Grant,
} from "@src/OscSheet/features/abilities/grantedAbilities";

interface DroppedItem {
  id?: string | null;
  type?: string;
  getFlag(scope: string, key: string): unknown;
  setFlag(scope: string, key: string, value: unknown): Promise<unknown>;
  toObject(): object;
}

interface DropActor {
  items: { get(id: string): unknown };
}

const sameGrant = (a: Grant | undefined, b: Grant) =>
  a?.type === b.type && (a.key ?? "") === b.key;

export function dropAbilityOnGroup(
  actor: DropActor,
  event: DragEvent,
  item: DroppedItem,
  create: (data: object) => Promise<unknown>,
): Promise<unknown> | undefined {
  if (item.type !== "ability") return undefined;
  const group = (event.target as Element | null)?.closest?.<HTMLElement>(
    "[data-ability-group]",
  )?.dataset.abilityGroup;
  if (!group) return undefined;
  const scope = game.system.id;
  const grant = grantFor(group);
  if (item.id && actor.items.get(item.id)) {
    const current = item.getFlag(scope, "grantedBy") as Grant | undefined;
    return sameGrant(current, grant)
      ? undefined
      : item.setFlag(scope, "grantedBy", grant);
  }
  if (group === NO_GROUP) return undefined;
  const data = item.toObject();
  foundry.utils.setProperty(data, `flags.${scope}.grantedBy`, grant);
  return create(data);
}
