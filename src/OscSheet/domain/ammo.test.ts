import { describe, it, expect } from "vitest";
import { findEquippedAmmo, requiredAmmo } from "@domain/ammo";

const weapon = (name: string, missile = true) => ({
  name,
  system: { missile },
});

const item = (name: string, quantity: number, equipped = true) => ({
  _id: name,
  name,
  type: "item",
  system: { equipped, quantity: { value: quantity } },
});

describe("requiredAmmo", () => {
  it.each([
    ["Long bow", "arrows"],
    ["Short bow +1", "arrows"],
    ["Crossbow", "bolts"],
    ["Sling", null],
    ["Dagger", null],
  ])("%s needs %s", (name, ammo) => {
    expect(requiredAmmo(weapon(name))).toBe(ammo);
  });
});

describe("findEquippedAmmo", () => {
  it("finds an equipped quiver", () => {
    const quiver = item("Arrow quiver", 20);
    expect(findEquippedAmmo([item("Sling stones", 10), quiver], "arrows")).toBe(
      quiver,
    );
  });

  it.each([
    ["Silver tipped arrow", "arrows", true],
    ["Arrows +1 (10)", "arrows", true],
    ["Crossbow Bolts +1 (2d6)", "bolts", true],
    ["Quarrels", "bolts", true],
    ["Sparrow", "arrows", false],
    ["Arrowhead", "arrows", false],
  ] as const)("%s counts as %s: %s", (name, kind, matches) => {
    const ammo = item(name, 10);
    expect(findEquippedAmmo([ammo], kind)).toBe(matches ? ammo : null);
  });

  it("ignores an unequipped quiver", () => {
    expect(findEquippedAmmo([item("Arrow quiver", 20, false)], "arrows")).toBe(
      null,
    );
  });

  it("ignores an empty quiver", () => {
    expect(findEquippedAmmo([item("Arrow quiver", 0)], "arrows")).toBe(null);
  });

  it("does not offer bolts for a bow", () => {
    expect(findEquippedAmmo([item("Crossbow bolt case", 30)], "arrows")).toBe(
      null,
    );
  });
});
