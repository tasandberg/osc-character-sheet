import type { RaceMode } from "./race/raceDraft";

export type HouseRule = { name: string; tag: string; detail: string };

export type HouseRuleSettings = {
  encumbranceOption: unknown;
  ascendingAC: unknown;
  maxHitPointsAtFirstLevel?: boolean;
  advancedHitDice?: boolean;
  multipleClasses?: boolean;
  raceMode?: RaceMode;
  liftRaceClassLimits?: boolean;
  liftRaceLevelLimits?: boolean;
};

const RACE_MODE: Record<RaceMode, { tag: string; detail: string }> = {
  separate: {
    tag: "Separate race",
    detail: "Separate — pick a race, then a class it allows",
  },
  asClass: {
    tag: "Race as class",
    detail: "Race as class — demihumans are classes of their own",
  },
};

const ENCUMBRANCE: Record<string, { tag: string; detail: string }> = {
  disabled: { tag: "No encumbrance", detail: "Off — weight isn’t tracked" },
  basic: {
    tag: "Basic encumbrance",
    detail: "Basic — armour and treasure count",
  },
  detailed: {
    tag: "Detailed encumbrance",
    detail:
      "Detailed — armour, weapons and treasure count; other gear is 80 coins",
  },
  complete: {
    tag: "Complete encumbrance",
    detail: "Complete — every item’s weight counts",
  },
  itembased: {
    tag: "Item-based encumbrance",
    detail: "Item-based — load is counted in items",
  },
};

export function houseRules({
  encumbranceOption,
  ascendingAC,
  maxHitPointsAtFirstLevel,
  advancedHitDice,
  multipleClasses,
  raceMode,
  liftRaceClassLimits,
  liftRaceLevelLimits,
}: HouseRuleSettings): HouseRule[] {
  const encumbrance =
    ENCUMBRANCE[String(encumbranceOption)] ?? ENCUMBRANCE.disabled;
  return [
    ascendingAC
      ? {
          name: "Armour class",
          tag: "Ascending AC",
          detail: "Ascending, with attack bonus",
        }
      : {
          name: "Armour class",
          tag: "Descending AC",
          detail: "Descending, with THAC0",
        },
    { name: "Encumbrance", ...encumbrance },
    ...(maxHitPointsAtFirstLevel
      ? [
          {
            name: "Hit points",
            tag: "Max HP at 1st level",
            detail:
              "1st-level characters start with the most their Hit Die allows",
          },
        ]
      : []),
    ...(advancedHitDice
      ? [
          {
            name: "Hit dice",
            tag: "Advanced Hit Dice",
            detail: "Classes use their optional higher Hit Die",
          },
        ]
      : []),
    ...(multipleClasses
      ? [
          {
            name: "Classes",
            tag: "Multiple classes",
            detail: "Demihumans may take more than one class",
          },
        ]
      : []),
    ...(raceMode ? [{ name: "Race", ...RACE_MODE[raceMode] }] : []),
    ...(liftRaceClassLimits
      ? [
          {
            name: "Race classes",
            tag: "Any class for any race",
            detail: "Any race may take any class",
          },
        ]
      : []),
    ...(liftRaceLevelLimits
      ? [
          {
            name: "Race levels",
            tag: "No race level limits",
            detail: "Only the class limits a character’s level",
          },
        ]
      : []),
  ];
}

const read = (key: string) => {
  try {
    const settings = game.settings as {
      get(ns: string, key: string): unknown;
    };
    return settings.get(game.system.id, key);
  } catch {
    return undefined;
  }
};

export const advancedHitDiceOn = () => read("advancedHitDice") === true;

export function readHouseRuleSettings(): HouseRuleSettings {
  return {
    encumbranceOption: read("encumbranceOption"),
    ascendingAC: read("ascendingAC"),
    advancedHitDice: advancedHitDiceOn(),
    multipleClasses: read("multipleClasses") === true,
  };
}
