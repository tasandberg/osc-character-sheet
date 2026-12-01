import { describe, it, expect } from "vitest";
import { houseRules } from "./houseRuleSettings";

describe("houseRules", () => {
  it("names the world's armour class and encumbrance rules", () => {
    expect(
      houseRules({ ascendingAC: false, encumbranceOption: "detailed" }).map(
        (r) => r.tag,
      ),
    ).toEqual(["Descending AC", "Detailed encumbrance"]);
    expect(
      houseRules({ ascendingAC: true, encumbranceOption: "complete" }).map(
        (r) => r.tag,
      ),
    ).toEqual(["Ascending AC", "Complete encumbrance"]);
  });

  it("names the race rule only when the world has races to apply it to", () => {
    expect(
      houseRules({
        ascendingAC: false,
        encumbranceOption: "basic",
        raceMode: "asClass",
      }).map((r) => r.tag),
    ).toEqual(["Descending AC", "Basic encumbrance", "Race as class"]);
  });

  it("names the advanced hit dice and multiple classes rules when enabled", () => {
    expect(
      houseRules({
        ascendingAC: false,
        encumbranceOption: "basic",
        advancedHitDice: true,
        multipleClasses: true,
      }).map((r) => r.tag),
    ).toEqual([
      "Descending AC",
      "Basic encumbrance",
      "Advanced Hit Dice",
      "Multiple classes",
    ]);
  });

  it("names lifted race limits", () => {
    expect(
      houseRules({
        ascendingAC: false,
        encumbranceOption: "basic",
        liftRaceClassLimits: true,
        liftRaceLevelLimits: true,
      }).map((r) => r.tag),
    ).toEqual([
      "Descending AC",
      "Basic encumbrance",
      "Any class for any race",
      "No race level limits",
    ]);
  });
});
