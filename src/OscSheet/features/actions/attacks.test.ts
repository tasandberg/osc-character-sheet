import { describe, it, expect } from "vitest";
import { selectAttackHint, selectAttacks } from "@features/actions/attacks";
import type { OSEActor } from "@domain/types";
import { raistlin } from "@src/OscSheet/__fixtures__/raistlin";

const withMagicDagger = (over: { ignoreBonusDamage?: boolean } = {}) =>
  ({
    ...raistlin,
    system: {
      ...raistlin.system,
      config: { ignoreBonusDamage: over.ignoreBonusDamage },
      thac0: { value: 19, bba: 1, mod: { melee: 0, missile: 0 } },
      weapons: [
        {
          ...raistlin.system.weapons[0],
          system: { ...raistlin.system.weapons[0].system, bonus: 1 },
        },
      ],
    },
  }) as unknown as OSEActor;

describe("selectAttacks", () => {
  const vm = selectAttacks(raistlin);

  it("keeps a melee+missile weapon as one row carrying both modes (melee first)", () => {
    const dagger = vm.filter((a) => a.name === "Dagger");
    expect(dagger).toHaveLength(1);
    expect(dagger[0].modes.map((m) => m.kind)).toEqual(["melee", "missile"]);
  });

  it("builds hit/damage roll specs: STR for melee, DEX hit for missile (no missile dmg mod)", () => {
    const dagger = vm.find((a) => a.name === "Dagger")!;
    const melee = dagger.modes.find((m) => m.kind === "melee")!;
    const missile = dagger.modes.find((m) => m.kind === "missile")!;
    // STR 9 → +0: no suffix, plain formula
    expect(melee.hit.label).toBe("1d20");
    expect(melee.hit.formula).toBe("1d20");
    expect(melee.dmg.label).toBe("1d4");
    // DEX 13 → +1 on the to-hit; missile damage gets no ability mod
    expect(missile.hit.label).toBe("1d20 +1(dex)");
    expect(missile.hit.formula).toBe("1d20+1");
    expect(missile.dmg.label).toBe("1d4");
  });

  it("carries quality labels and skips non-equipped weapons", () => {
    const staff = vm.find((a) => a.name === "Quarterstaff")!;
    expect(staff.qualities).toEqual([
      { label: "Two-handed", icon: "fa-hand-fist" },
      { label: "Slow", icon: "fa-hourglass" },
    ]);
    // single-mode (melee-only) weapon
    expect(staff.modes.map((m) => m.kind)).toEqual(["melee"]);
  });

  it("a magic weapon's bonus lands on the roll, the display and the tip alike", () => {
    const melee = selectAttacks(withMagicDagger(), {
      settings: { ascendingAC: false, ignoreAttackBonusOnDamageRoll: false },
    })[0].modes[0];
    expect(melee.hit.formula).toBe("1d20+1");
    expect(melee.hitDisplay).toBe("+1");
    expect(melee.hitTip).toBe("1d20 + 1 (weapon)");
    expect(melee.dmg.formula).toBe("1d4+1");
    expect(melee.dmgDisplay).toBe("1d4+1");
    expect(melee.dmgDie).toBe("1d4");
    expect(melee.dmgModDisplay).toBe("+1");
    expect(melee.dmgTip).toBe("1d4 + 1 (weapon)");
  });

  it("respects the damage opt-outs and the ascending-AC base attack bonus", () => {
    const worldOptOut = selectAttacks(withMagicDagger(), {
      settings: { ascendingAC: true, ignoreAttackBonusOnDamageRoll: true },
    })[0].modes[0];
    expect(worldOptOut.hit.formula).toBe("1d20+1+1");
    expect(worldOptOut.dmg.formula).toBe("1d4");

    const actorOptOut = selectAttacks(withMagicDagger({ ignoreBonusDamage: true }), {
      settings: { ascendingAC: false, ignoreAttackBonusOnDamageRoll: false },
    })[0].modes[0];
    expect(actorOptOut.dmg.formula).toBe("1d4");
  });
});

describe("selectAttacks unarmed fallback", () => {
  const settings = { ascendingAC: false, ignoreAttackBonusOnDamageRoll: false };
  const strong = (weapons: unknown[]) =>
    ({
      ...raistlin,
      system: {
        ...raistlin.system,
        scores: { str: { mod: 2 }, dex: { mod: 1 } },
        thac0: { value: 19, bba: 0, mod: { melee: 0, missile: 0 } },
        weapons,
      },
    }) as unknown as OSEActor;

  it("gives a single Unarmed melee row rolling 1d2 with STR on hit and damage", () => {
    const stowed = raistlin.system.weapons.map((w) => ({
      ...w,
      system: { ...w.system, equipped: false },
    }));
    const vm = selectAttacks(strong(stowed), { settings });

    expect(vm.map((a) => a.name)).toEqual(["Unarmed"]);
    expect(vm[0].modes.map((m) => m.kind)).toEqual(["melee"]);
    expect(vm[0].modes[0].hit.formula).toBe("1d20+2");
    expect(vm[0].modes[0].dmg.formula).toBe("1d2+2");
  });

  it("drops the Unarmed row once a weapon is equipped", () => {
    const vm = selectAttacks(strong(raistlin.system.weapons), { settings });

    expect(vm.length).toBeGreaterThan(0);
    expect(vm.map((a) => a.name)).not.toContain("Unarmed");
  });
});

describe("selectAttackHint", () => {
  const off = { ascendingAC: false, ignoreAttackBonusOnDamageRoll: false };
  const on = { ...off, ascendingAC: true };

  it("shows THAC0 in descending-AC worlds", () => {
    expect(selectAttackHint(withMagicDagger(), off)).toEqual({ label: "THAC0", value: "19" });
  });

  it("shows the attack bonus in ascending-AC worlds, and nothing at +0", () => {
    expect(selectAttackHint(withMagicDagger(), on)).toEqual({ label: "Attack Bonus", value: "+1" });
    const noBonus = withMagicDagger();
    noBonus.system.thac0.bba = 0;
    expect(selectAttackHint(noBonus, on)).toBeUndefined();
  });
});
