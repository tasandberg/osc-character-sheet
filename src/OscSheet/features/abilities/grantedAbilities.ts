import { useEffect, useState } from "react";
import type {
  OSEActor,
  OseAbility,
  OseClassItem,
  OseRaceItem,
} from "@domain/types";

export type GrantingItem = OseClassItem | OseRaceItem;

export interface GrantLink {
  uuid: string;
  level: number;
  name: string | null;
  requirements: string;
}

export type GrantLinks = Record<string, GrantLink[]>;

export interface Grant {
  type: string;
  key: string;
}

export const NO_GROUP = "none";

const same = (a: string, b: string) =>
  (a ?? "").toLocaleLowerCase().trim() === (b ?? "").toLocaleLowerCase().trim();

const toKey = (name: string) =>
  (name ?? "")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");

export const itemKey = (item: GrantingItem) => (item.id ?? item.name) as string;

export const groupKey = (item: GrantingItem) =>
  `${item.type}.${item.system.key ?? ""}`;

export const grantFor = (group: string): Grant => {
  const [type = NO_GROUP, ...rest] = group.split(".");
  return { type, key: rest.join(".") };
};

const unresolvedLinks = (item: GrantingItem): GrantLink[] =>
  (item.system.abilities ?? []).map(({ uuid, level }) => ({
    uuid,
    level,
    name: null,
    requirements: "",
  }));

export function grantingItems(actor: OSEActor): GrantingItem[] {
  const classes = actor.system.classes ?? [];
  if (!classes.length) return [];
  const race = actor.system.race;
  return race ? [...classes, race] : classes;
}

const abilitySource = (ability: OseAbility) => {
  const stats = (ability as { _stats?: { compendiumSource?: string | null } })
    ._stats;
  const flags = ability.flags as { core?: { sourceId?: string } } | undefined;
  return stats?.compendiumSource ?? flags?.core?.sourceId ?? "";
};

const ownedKey = (name: string, requirements: string) =>
  `${name}|${requirements}`.toLocaleLowerCase().trim();

const plainName = (name: string) =>
  (name ?? "").toLocaleLowerCase().replace(/\s+/g, " ").trim();

const withoutTag = (name: string) => name.replace(/\s*\([^()]*\)$/, "");

const sameName = (a: string, b: string) => {
  const [x, y] = [plainName(a), plainName(b)];
  return x === y || withoutTag(x) === y || x === withoutTag(y);
};

export const grantLevel = (item: GrantingItem) =>
  item.type === "race" ? 1 : (item as OseClassItem).system.level;

const ownedAbilities = (actor: OSEActor) =>
  Object.values(actor.system.abilities ?? {}) as OseAbility[];

const systemFlags = (ability: OseAbility) =>
  (
    ability.flags as Record<
      string,
      { grantedBy?: Grant; classTarget?: { classKey?: string } } | undefined
    >
  )?.[game.system.id];

function isLinked(ability: OseAbility, links: GrantLink[]) {
  const source = abilitySource(ability);
  const requirements = ability.system.requirements ?? "";
  return links.some(
    (l) =>
      (source && source === l.uuid) ||
      (l.name !== null &&
        same(ability.name, l.name) &&
        same(requirements, l.requirements)),
  );
}

function abilityOwner(
  ability: OseAbility,
  owners: GrantingItem[],
  links: GrantLinks,
): GrantingItem | null {
  const { grantedBy, classTarget } = systemFlags(ability) ?? {};
  if (grantedBy?.type === NO_GROUP) return null;
  const find = (type: string, key?: string) =>
    owners.find((o) => o.type === type && o.system.key === key);
  const named = (ability.system.requirements ?? "")
    .split(",")
    .map(toKey)
    .filter(Boolean);
  const byName = (type: string) =>
    owners.find((o) => o.type === type && named.includes(o.system.key ?? ""));
  return (
    (grantedBy && find(grantedBy.type, grantedBy.key)) ||
    (classTarget?.classKey && find("class", classTarget.classKey)) ||
    byName("class") ||
    byName("race") ||
    owners.find((o) =>
      isLinked(ability, links[itemKey(o)] ?? unresolvedLinks(o)),
    ) ||
    null
  );
}

export function hasMissingAbilities(
  actor: OSEActor,
  item: GrantingItem,
  links: GrantLinks,
): boolean {
  const resolved = links[itemKey(item)];
  if (!resolved) return false;
  const owners = grantingItems(actor);
  const abilities = ownedAbilities(actor);
  const owned = abilities.map((a) => ({
    name: a.name,
    requirements: a.system.requirements ?? "",
    source: abilitySource(a),
  }));
  const grouped = abilities
    .filter((a) => {
      const owner = abilityOwner(a, owners, links);
      return !!owner && itemKey(owner) === itemKey(item);
    })
    .map((a) => a.name);
  return resolved
    .filter((l) => l.level <= grantLevel(item))
    .some(
      (l) =>
        !owned.some(
          (o) =>
            (o.source && o.source === l.uuid) ||
            ownedKey(o.name, o.requirements) ===
              ownedKey(l.name ?? "", l.requirements),
        ) && !grouped.some((name) => sameName(name, l.name ?? "")),
    );
}

export function groupAbilities(
  actor: OSEActor,
  links: GrantLinks,
): { byItem: Record<string, string[]>; ungranted: string[] } {
  const items = grantingItems(actor);
  const byItem: Record<string, string[]> = Object.fromEntries(
    items.map((i) => [itemKey(i), []]),
  );
  const ungranted: string[] = [];
  for (const ability of ownedAbilities(actor)) {
    const owner = abilityOwner(ability, items, links);
    (owner ? byItem[itemKey(owner)] : ungranted).push(ability._id as string);
  }
  return { byItem, ungranted };
}

type Wanted = { uuid: string; level: number }[];

async function resolveLinks(wanted: Wanted): Promise<GrantLink[]> {
  const links: GrantLink[] = [];
  for (const { uuid, level } of wanted) {
    const doc = (await fromUuid(uuid)) as {
      name: string;
      system?: { requirements?: string };
    } | null;
    if (doc)
      links.push({
        uuid,
        level,
        name: doc.name,
        requirements: doc.system?.requirements ?? "",
      });
  }
  return links;
}

export function useGrantLinks(actor: OSEActor): GrantLinks {
  const signature = JSON.stringify(
    grantingItems(actor).map((i) => [
      itemKey(i),
      (i.system.abilities ?? []).map(({ uuid, level }) => ({ uuid, level })),
    ]),
  );
  const [links, setLinks] = useState<GrantLinks>({});
  useEffect(() => {
    let cancelled = false;
    const wanted = JSON.parse(signature) as [string, Wanted][];
    void Promise.all(
      wanted.map(
        async ([key, links]) => [key, await resolveLinks(links)] as const,
      ),
    ).then((entries) => {
      if (!cancelled) setLinks(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [signature]);
  return links;
}
