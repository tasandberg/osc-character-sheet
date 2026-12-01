// @vitest-environment jsdom
import { describe, it, expect, beforeAll } from "vitest";
import { dropAbilityOnGroup } from "./abilityDrop";

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.game = { system: { id: "ose" } };
  g.foundry = {
    utils: {
      setProperty: (
        obj: Record<string, unknown>,
        path: string,
        value: unknown,
      ) => {
        const keys = path.split(".");
        const last = keys.pop()!;
        let node = obj;
        for (const k of keys)
          node = (node[k] ??= {}) as Record<string, unknown>;
        node[last] = value;
      },
    },
  };
});

const dropOn = (group: string) => {
  const section = document.createElement("section");
  section.dataset.abilityGroup = group;
  const target = section.appendChild(document.createElement("span"));
  return { target } as unknown as DragEvent;
};

const ability = (id: string, grantedBy?: object) => {
  const flags: Record<string, unknown> = { grantedBy };
  return {
    id,
    type: "ability",
    flags,
    getFlag: (_: string, key: string) => flags[key],
    setFlag: async (_: string, key: string, value: unknown) => {
      flags[key] = value;
    },
    toObject: () => ({ name: id }),
  };
};

describe("dropAbilityOnGroup", () => {
  it("regroups an owned ability by writing the section's grant", async () => {
    const owned = ability("Read Languages");
    const actor = {
      items: { get: (id: string) => (id === owned.id ? owned : undefined) },
    };

    await dropAbilityOnGroup(
      actor,
      dropOn("class.thief"),
      owned,
      async () => null,
    );
    expect(owned.flags.grantedBy).toEqual({ type: "class", key: "thief" });

    await dropAbilityOnGroup(actor, dropOn("none"), owned, async () => null);
    expect(owned.flags.grantedBy).toEqual({ type: "none", key: "" });
  });

  it("creates a new ability granted by the section it lands on", async () => {
    const actor = { items: { get: () => undefined } };
    const created: object[] = [];
    await dropAbilityOnGroup(
      actor,
      dropOn("race.elf"),
      ability("Infravision"),
      async (data) => created.push(data),
    );
    expect(created).toEqual([
      {
        name: "Infravision",
        flags: { ose: { grantedBy: { type: "race", key: "elf" } } },
      },
    ]);
  });
});
