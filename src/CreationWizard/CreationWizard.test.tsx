// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { setWorld } from "@features/portraitImage/__fixtures__/dragWorld";
import { useOscSettings } from "@src/OscSheet/settings";
import { CreationWizard } from "./CreationWizard";
import { stubLiveSettingsAsGM } from "./__fixtures__/liveSettings";
import { settingRules } from "./foundryRules";
import type { CartLine, GearItem } from "./gear/gearTypes";
import type { CreationRace } from "./race/raceItems";
import type { NewCharacter } from "./review/newCharacter";
import type {
  ClassDetail,
  ClassStats,
  CreationClass,
  CreationRules,
  RaceDetail,
} from "./rules";
import {
  ABILITIES,
  ARRANGE,
  IN_ORDER,
  type AbilityScores,
} from "./scores/scoresDraft";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
let rolls: { total: number; dice: number[] }[];
let rolledFormulas: string[];
let details: Map<string, (detail: ClassDetail) => void>;
let raceDetails: Map<string, (detail: RaceDetail) => void>;
let hitPointRolls: string[];
let goldRolls: { total: number; dice: number[] }[];
let goldFormulas: string[];
let previewedCarts: CartLine[][];
let previewedScores: AbilityScores[];
let openedSheets: string[];
let titles: string[];
let createdCharacters: NewCharacter[];
let creationSucceeds: boolean;
let finished: boolean;

const classItem = (
  name: string,
  cls: Partial<CreationClass> & { maxLevel: number },
): CreationClass => ({
  uuid: `Compendium.classes.${name}`,
  key: name.toLowerCase(),
  name,
  requirements: {},
  primeRequisites: [],
  hitDie: "1d8",
  languages: ["Alignment", "Common"],
  demihuman: false,
  casts: false,
  tables: [],
  ...cls,
});

const classes: CreationClass[] = [
  classItem("Dwarf", {
    requirements: { con: 9 },
    primeRequisites: ["str"],
    maxLevel: 1,
    demihuman: true,
    languages: ["Alignment", "Common", "Dwarvish"],
  }),
  classItem("Fighter", { primeRequisites: ["str"], maxLevel: 1 }),
  classItem("Halfling", {
    requirements: { con: 9, dex: 9 },
    primeRequisites: ["dex", "str"],
    hitDie: "1d6",
    maxLevel: 1,
    demihuman: true,
  }),
  classItem("Thief", {
    primeRequisites: ["dex"],
    hitDie: "1d4",
    maxLevel: 10,
    armour: "Leather, no shields",
    weapons: "Any",
    tables: [
      {
        key: "skills",
        label: "Thief Skills",
        columns: [
          { key: "cs", name: "Climb sheer surfaces" },
          { key: "hn", name: "Hear noise" },
        ],
        rows: [{ cs: 87, hn: "1-2" }],
      },
    ],
  }),
];

const race = (name: string, props: Partial<CreationRace>): CreationRace => ({
  uuid: `Compendium.races.${name}`,
  name,
  key: name.toLowerCase(),
  description: "",
  requirements: {},
  modifiers: {},
  classLimits: [],
  languages: [],
  infravision: null,
  saveBonuses: [],
  abilities: [],
  source: { name, type: "race" },
  ...props,
});

const races: CreationRace[] = [
  race("Dwarf", {
    requirements: { con: { min: 9, max: null } },
    modifiers: { con: 1, cha: -1 },
    classLimits: [
      { classKey: "cleric", maxLevel: 8, npcOnly: true },
      { classKey: "fighter", maxLevel: 10, npcOnly: false },
      { classKey: "thief", maxLevel: 9, npcOnly: false },
    ],
    languages: ["Common", "Dwarvish", "Gnomish"],
    infravision: 60,
    saveBonuses: [{ saves: [], bonus: null, against: "poison, spells, wands" }],
    abilities: [{ uuid: "Compendium.abilities.infravision", level: 1 }],
  }),
  race("Half-Elf", {
    requirements: { con: { min: 9, max: null }, cha: { min: 9, max: null } },
  }),
  race("Half-Orc", {
    modifiers: { str: 1, con: 1, cha: -2 },
    classLimits: [
      { classKey: "fighter", maxLevel: 10, npcOnly: false },
      { classKey: "thief", maxLevel: 8, npcOnly: false },
    ],
    languages: ["Common", "Orcish"],
    infravision: 60,
  }),
  race("Human", {}),
];

const classStats = (cls: CreationClass, level: number): ClassStats => {
  const die = cls.hitDie.slice(1);
  const row = (i: number) => ({
    xp: i * 1200,
    thac0: 19 - i,
    saves: [13, 14, 13, 16, 15].map((save) => save - i),
  });
  return {
    xp: row(level - 1).xp,
    nextXp: level < cls.maxLevel ? row(level).xp : null,
    hd: `${level}${die}`,
    thac0: row(level - 1).thac0,
    bba: level - 1,
    saves: row(level - 1).saves,
    spellSlots: [],
    conLevels: level,
  };
};

const xpBonus = (cls: CreationClass, scores: AbilityScores) => {
  if (cls.primeRequisites.length > 1)
    return cls.primeRequisites.every((a) => scores[a]! >= 13) ? 10 : 0;
  const score = scores[cls.primeRequisites[0]]!;
  return score <= 5
    ? -20
    : score <= 8
      ? -10
      : score <= 12
        ? 0
        : score <= 15
          ? 5
          : 10;
};

const thiefDetail: ClassDetail = {
  description: "<p>Thieves live by their skills of deception and stealth.</p>",
  abilities: [
    {
      name: "Back-stab",
      description: "<p>+4 to hit and double damage.</p>",
      level: 1,
    },
  ],
};

const gear = (
  name: string,
  category: GearItem["category"],
  cost: number,
  weight: number,
  detail?: string,
): GearItem => ({
  uuid: `Compendium.gear.${name}`,
  name,
  img: "",
  category,
  cost,
  weight,
  detail,
});

const catalog: GearItem[] = [
  gear("Arrows (quiver of 20)", "ammunition", 5, 0),
  gear("Dagger", "weapons", 3, 10, "1d4, melee, missile"),
  gear("Plate mail", "armour", 50, 500, "AC 3 [16]"),
  gear("Rope (50′)", "gear", 1, 0),
  gear("Sword", "weapons", 10, 60, "1d8"),
];

const rules: CreationRules = {
  classes,
  classDetail: (uuid) => new Promise((resolve) => details.set(uuid, resolve)),
  classStats,
  xpBonus,
  races: [],
  raceDetail: (uuid) =>
    new Promise((resolve) => raceDetails.set(uuid, resolve)),
  raceScores: (scores, race) =>
    Object.fromEntries(
      ABILITIES.filter((a) => scores[a] !== undefined).map((a) => [
        a,
        Math.min(18, Math.max(3, scores[a]! + (race?.modifiers[a] ?? 0))),
      ]),
    ),
  modifiers: (scores) =>
    Object.fromEntries(
      Object.entries(scores).map(([key, value]) => [
        key,
        value! >= 13 ? 1 : value! <= 8 ? -1 : 0,
      ]),
    ) as AbilityScores,
  rollScore: async (_label, formula) => {
    rolledFormulas.push(formula);
    return rolls.shift()!;
  },
  scoreMethods: [IN_ORDER, ARRANGE, "manual"],
  maxHitPointsAtFirstLevel: false,
  ascendingAC: false,
  raceMode: "separate",
  liftRaceClassLimits: false,
  liftRaceLevelLimits: false,
  saveNames: [
    "Death Poison",
    "Wands",
    "Paralysis Petrify",
    "Breath Attacks",
    "Spells Rods Staves",
  ],
  maximumHitPoints: () => 8,
  rollHitPoints: async (formula) => {
    hitPointRolls.push(formula);
    return { total: 3, dice: [4] };
  },
  alignmentText: async () => ({
    neutral: "Neutral beings believe in a balance between Law and Chaos.",
  }),
  rollStartingGold: async (formula) => {
    goldFormulas.push(formula);
    return goldRolls.shift()!;
  },
  loadGearCatalog: async () => catalog,
  previewLoad: async (cart, items, scores) => {
    previewedCarts.push(cart);
    previewedScores.push(scores);
    const carried = cart.reduce(
      (sum, line) =>
        sum +
        (items.find((item) => item.uuid === line.uuid)?.weight ?? 0) *
          line.quantity,
      0,
    );
    const heavy = carried > 400;
    return {
      armourClass: 7,
      enabled: true,
      value: carried,
      max: 1600,
      pct: carried / 1600,
      label: `${carried} / 1600 cn`,
      tier: heavy ? "Lightly encumbered" : "Unencumbered",
      movement: { base: heavy ? 90 : 120, encounter: 40, overland: 24 },
    };
  },
  openItemSheet: (uuid) => openedSheets.push(uuid),
  createCharacter: async (character) => {
    createdCharacters.push(character);
    return creationSucceeds;
  },
};

function open(wizardRules = rules, Wizard = CreationWizard) {
  details = new Map();
  raceDetails = new Map();
  rolledFormulas = [];
  hitPointRolls = [];
  goldRolls = [];
  goldFormulas = [];
  previewedCarts = [];
  previewedScores = [];
  openedSheets = [];
  titles = [];
  createdCharacters = [];
  creationSucceeds = true;
  finished = false;
  rolls = [12, 7, 10, 15, 8, 11].map((total) => ({
    total,
    dice: [total - 2, 1, 1],
  }));
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() =>
    root.render(
      <Wizard
        worldName="Hollow Fen"
        houseRules={[]}
        rules={wizardRules}
        onTitle={(title) => titles.push(title)}
        onCreated={() => (finished = true)}
      />,
    ),
  );
}

function close() {
  act(() => root.unmount());
  host.remove();
}

afterEach(close);

const buttons = () => [...host.querySelectorAll("button")];
const button = (name: string) =>
  buttons().find(
    (b) =>
      b.getAttribute("aria-label") === name || b.textContent?.trim() === name,
  );
const press = (name: string) => act(() => button(name)!.click());
const pressAsync = (name: string) =>
  act(async () => {
    button(name)!.click();
  });
const currentStep = () =>
  host.querySelector('[aria-current="step"]')?.textContent;
const next = () => buttons().find((b) => b.textContent?.startsWith("Next"))!;
const aside = () => host.querySelector("aside")!.textContent;
const rows = () =>
  [...host.querySelectorAll("tbody tr")].map((row) => ({
    text: row.textContent,
    disabled: row.getAttribute("aria-disabled") === "true",
  }));
const radio = (name: string) =>
  host.querySelector<HTMLInputElement>(
    `input[type=radio][aria-label="${name}"]`,
  )!;

const type = (label: string, value: string) =>
  setInput(
    host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!,
    value,
  );

const typeField = (label: string, value: string) =>
  setInput(
    [...host.querySelectorAll("label")]
      .find((l) => l.textContent?.startsWith(label))!
      .querySelector("input")!,
    value,
  );

function setInput(input: HTMLInputElement, value: string) {
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  act(() => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const ABILITY_LABELS = [
  "Strength",
  "Intelligence",
  "Wisdom",
  "Dexterity",
  "Constitution",
  "Charisma",
];

const choose = (label: string) =>
  act(() =>
    [...host.querySelectorAll("label")]
      .find((l) => l.textContent === label)!
      .querySelector("input")!
      .click(),
  );
const stepNames = () =>
  [...host.querySelectorAll('nav[aria-label="Creation steps"] li')].map(
    (li) => li.textContent,
  );
const openSeparate = () => open({ ...rules, races });

function enterScores(values: string[]) {
  choose("Enter manually");
  values.forEach((value, i) => type(ABILITY_LABELS[i], value));
}

async function toDetails() {
  enterScores(["13", "8", "7", "15", "8", "11"]);
  act(() => next().click());
  act(() => radio("Thief").click());
  await act(async () => next().click());
}

const hitPoints = () =>
  host.querySelector<HTMLInputElement>('input[aria-label="Hit points"]')!.value;
const saves = () =>
  [
    ...host.querySelectorAll(
      'dl[aria-label="Saving throws, roll d20 at or above target"] dd',
    ),
  ].map((dd) => dd.textContent);

describe("CreationWizard", () => {
  it("holds Next until the current step is complete, then advances", () => {
    open();
    expect(currentStep()).toBe("1Ability Scores");
    expect(next().getAttribute("aria-disabled")).toBe("true");
    expect(host.textContent).toContain("Roll your scores to continue");

    act(() => next().click());
    expect(currentStep()).toBe("1Ability Scores");

    enterScores(["13", "8", "7", "15", "8", "11"]);
    expect(next().getAttribute("aria-disabled")).toBe("false");
    act(() => next().click());
    expect(currentStep()).toBe("2Class");
  });

  it("links back to done steps with their summary, but not to unfinished ones", () => {
    open();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());

    expect(button("3Details")).toBeUndefined();
    press("1Ability Scores13 8 7 15 8 11");
    expect(currentStep()).toBe("1Ability Scores");
  });

  it("shows Back only after the first step", () => {
    open();
    expect(button("Back")).toBeUndefined();

    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());
    press("Back");
    expect(currentStep()).toBe("1Ability Scores");
  });

  it("starts fresh when the window is reopened", () => {
    open();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());
    close();

    open();
    expect(currentStep()).toBe("1Ability Scores");
    expect(button("1Ability Scores")).toBeUndefined();
  });

  it("rolls 3d6 down the line one score at a time, then the rest together", async () => {
    open();
    expect(button("Roll INT")).toBeUndefined();

    await pressAsync("Roll STR");
    expect(host.textContent).toContain("12+0");
    expect(button("Roll remaining 5")).toBeDefined();
    expect(host.textContent).toContain("Roll five more to continue");

    await pressAsync("Roll remaining 5");
    expect(host.textContent).toContain("15+1");
    expect(host.textContent).toContain("7−1");
    expect(button("Roll remaining 0")).toBeUndefined();
    expect(next().getAttribute("aria-disabled")).toBe("false");
  });

  it("offers only the score methods the referee allows, starting on the first", () => {
    open({ ...rules, scoreMethods: [ARRANGE, "manual"] });
    expect(
      [...host.querySelectorAll("input[type=radio]")].map(
        (input) => input.closest("label")!.textContent,
      ),
    ).toEqual(["3d6 and arrange", "Enter manually"]);
    expect(button("Roll six totals")).toBeDefined();
  });

  it("names the only allowed score method instead of asking", () => {
    open({ ...rules, scoreMethods: ["manual"] });
    expect(host.querySelector("[role=radiogroup]")).toBeNull();
    expect(host.textContent).toContain("Enter manually");
    expect(host.textContent).toContain("Type in scores rolled at the table");
    type("Strength", "13");
    expect(host.textContent).toContain("Enter INT, WIS, DEX, CON, CHA");
  });

  it("names a lone custom method and rolls its formula down the line", async () => {
    open({
      ...rules,
      scoreMethods: [
        {
          id: "a1",
          label: "Heroic",
          formula: "4d6dl",
          arrange: false,
          enabled: true,
        },
      ],
    });
    expect(host.querySelector("[role=radiogroup]")).toBeNull();
    expect(host.textContent).toContain("Heroic");
    expect(host.textContent).toContain("Roll 4d6dl per score");

    await pressAsync("Roll STR");
    expect(rolledFormulas).toEqual(["4d6dl"]);
    expect(host.textContent).toContain("12+0");
  });

  it("offers a custom arrange method beside 3d6 down the line, rolling its formula", async () => {
    open({
      ...rules,
      scoreMethods: [
        IN_ORDER,
        {
          id: "a1",
          label: "Heroic",
          formula: "4d6dl",
          arrange: true,
          enabled: true,
        },
      ],
    });
    choose("Heroic");
    await pressAsync("Roll six totals");
    expect(rolledFormulas).toEqual(Array(6).fill("4d6dl"));
  });

  it("shows the wizard settings to the GM only", () => {
    setWorld({}, { isGM: false });
    open();
    expect(button("Wizard settings")).toBeUndefined();
    close();

    setWorld({}, { isGM: true });
    open();
    expect(button("House rules · 0")).toBeDefined();
    expect(
      host.querySelector('[aria-label="Campaign house rules"]'),
    ).toBeNull();
    press("Wizard settings");
    expect(button("Ability scores")!.getAttribute("aria-selected")).toBe(
      "true",
    );
  });

  it("opens and closes the house rules repeatedly", () => {
    setWorld({}, { isGM: true });
    open();
    const rulesOpen = () =>
      !!host.ownerDocument.querySelector('[aria-label="House rules"]');
    press("House rules · 0");
    expect(rulesOpen()).toBe(true);
    press("House rules · 0");
    expect(rulesOpen()).toBe(false);
    press("House rules · 0");
    expect(rulesOpen()).toBe(true);
  });

  it("places rolled totals on abilities and returns them to the pool", async () => {
    open();
    choose("3d6 and arrange");
    await pressAsync("Roll six totals");
    expect(host.textContent).toContain("6 to place");

    press("15, rolled 13 1 1");
    press("Place 15 on DEX");
    expect(host.textContent).toContain("5 to place");
    expect(host.textContent).toContain("Place 5 more rolls to continue");

    press("DEX 15");
    press("Return 15 to the rolls");
    expect(host.textContent).toContain("6 to place");

    press("Place the rest in order");
    expect(next().getAttribute("aria-disabled")).toBe("false");
  });

  it("swaps a picked-up score with another ability and announces it", async () => {
    open();
    choose("3d6 and arrange");
    await pressAsync("Roll six totals");
    press("Place the rest in order");

    press("DEX 15");
    press("Swap 15 with STR 12");
    expect(button("STR 15")).toBeDefined();
    expect(button("DEX 12")).toBeDefined();
    expect(host.querySelector("[aria-live]")!.textContent).toBe(
      "Swapped: 15 on STR, 12 on DEX.",
    );
  });

  it("drops a picked-up roll with Escape", async () => {
    open();
    choose("3d6 and arrange");
    await pressAsync("Roll six totals");

    press("15, rolled 13 1 1");
    expect(button("Place 15 on DEX")).toBeDefined();
    act(() => {
      button("15, rolled 13 1 1")!.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(button("Place 15 on DEX")).toBeUndefined();
    expect(button("15, rolled 13 1 1")!.getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("flags manual scores outside 3 to 18 and names what blocks Next", () => {
    open();
    enterScores(["13", "8", "7", "19", "8", ""]);

    expect(host.textContent).toContain("Scores run 3 to 18");
    expect(
      host
        .querySelector('input[aria-label="Dexterity"]')!
        .getAttribute("aria-invalid"),
    ).toBe("true");
    expect(host.textContent).toContain("Fix DEX and enter CHA to continue");
  });

  it("lists classes by what the scores allow so far", () => {
    open();
    expect(aside()).toBe(
      "Available optionsRoll or enter scores to see your options.",
    );

    enterScores(["13", "8", "7", "15"]);
    expect(aside()).toContain("waiting on CON, CHA");
    expect(aside()).toContain("DwarfCON 9+");

    type("Constitution", "8");
    expect(
      [...host.querySelectorAll("aside li")]
        .filter((row) => row.getAttribute("aria-disabled") === "true")
        .map((row) => row.textContent),
    ).toEqual(["DwarfRequires CON 9", "HalflingRequires CON 9, DEX 9"]);
  });

  it("shows the XP adjustment of each class the scores allow", () => {
    open();
    enterScores(["7", "8", "7", "15", "8", "11"]);
    expect(aside()).toContain("Classes (2/4)");
    expect(aside()).toContain("Fighter−10% XP");
    expect(aside()).toContain("Thief+5% XP");
  });

  it("offers only the classes the scores allow, then summarises the choice", async () => {
    open();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());

    expect(rows()).toEqual([
      { text: "DwarfSTRCON 91d8Dwarf requires CON 9", disabled: true },
      { text: "FighterSTR—1d8+5% from STR 13", disabled: false },
      {
        text: "HalflingDEX, STRCON 9, DEX 91d6Halfling requires CON 9 and DEX 9",
        disabled: true,
      },
      { text: "ThiefDEX—1d4+5% from DEX 15", disabled: false },
    ]);
    expect(radio("Dwarf").disabled).toBe(true);
    expect(next().getAttribute("aria-disabled")).toBe("true");
    expect(host.textContent).toContain("Choose a class to continue");

    act(() => radio("Thief").click());
    expect(next().getAttribute("aria-disabled")).toBe("false");
    await act(async () => next().click());
    expect(button("2ClassThief · +5% XP")).toBeDefined();
  });

  it("describes the chosen class once its compendium entries load", async () => {
    open();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());
    act(() => radio("Thief").click());

    const panel = () =>
      host.querySelector('aside[aria-label="Thief at first level"]')!;
    expect(panel().querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(panel().textContent).toContain("Hit die1d4");
    expect(panel().textContent).toContain("Prime req.+5% from DEX 15");
    expect(panel().textContent).toContain("THAC019 [+0]");
    expect(panel().textContent).toContain("Next level1,200 xp");

    await act(async () =>
      details.get("Compendium.classes.Thief")!(thiefDetail),
    );
    expect(panel().querySelector('[aria-busy="true"]')).toBeNull();
    expect(panel().textContent).toContain(
      "Thieves live by their skills of deception and stealth.",
    );
    expect(panel().textContent).toContain("ArmourLeather, no shields");
    expect(panel().textContent).toContain("WeaponsAny");
    const backStab = button("Back-stab")!;
    const backStabText = () =>
      document.getElementById(backStab.getAttribute("aria-controls")!)!;
    expect(backStab.getAttribute("aria-expanded")).toBe("false");
    expect(backStabText().hasAttribute("hidden")).toBe(true);
    act(() => backStab.click());
    expect(backStab.getAttribute("aria-expanded")).toBe("true");
    expect(backStabText().hasAttribute("hidden")).toBe(false);
    expect(backStabText().textContent).toBe("+4 to hit and double damage.");
    expect(panel().textContent).toContain("Climb sheer surfaces87");
    expect(panel().textContent).toContain("Hear noise1-2");
  });

  it("drops the Race step and moves on to Class when the GM switches to race as class", async () => {
    stubLiveSettingsAsGM();
    open({ ...rules, races }, (props) => (
      <CreationWizard
        {...props}
        rules={{ ...props.rules, ...settingRules(useOscSettings()) }}
      />
    ));
    await pressAsync("Roll all six");
    act(() => next().click());
    expect(currentStep()).toBe("2Race");

    press("Wizard settings");
    press("Race and class");
    choose("Race as class");
    expect(
      [...host.querySelectorAll("label")]
        .find((l) => l.textContent === "No race level limits")!
        .querySelector("input")!.disabled,
    ).toBe(true);
    expect(stepNames()).not.toContain("2Race");
    expect(stepNames()).toHaveLength(5);
    expect(currentStep()).toBe("2Class");
    expect(next().textContent).toBe("Next: Details");
    expect(button("Back")).toBeDefined();
    vi.unstubAllGlobals();
  });

  it("adds a Race step by default when the world has race items", () => {
    open();
    expect(stepNames()).toHaveLength(5);
    close();

    openSeparate();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    expect(stepNames()).toEqual([
      "1Ability Scores",
      "2Race",
      "3Class",
      "4Details",
      "5Gear",
      "6Review",
    ]);
    const tabs = () =>
      [...host.querySelectorAll<HTMLElement>('aside [role="tab"]')].map(
        (tab) => [tab.textContent, tab.getAttribute("aria-selected")],
      );
    const panel = () => host.querySelector('aside [role="tabpanel"]')!;
    expect(tabs()).toEqual([
      ["Races (2/4)", "true"],
      ["Classes (2/2)", "false"],
    ]);
    expect(panel().textContent).toBe(
      "DwarfRequires CON 9Half-ElfRequires CON 9Half-Orc+1 CON, +1 STR, −2 CHAHumanno modifiers",
    );

    act(() =>
      host.querySelectorAll<HTMLElement>('aside [role="tab"]')[1].click(),
    );
    expect(tabs().map(([, selected]) => selected)).toEqual(["false", "true"]);
    expect(panel().textContent).toBe("Fighter+5% XPThief+5% XP");

    act(() => next().click());
    expect(currentStep()).toBe("2Race");
    expect(
      rows()
        .filter((r) => !r.disabled)
        .map((r) => r.text),
    ).toEqual([
      "Half-Orc—+1 CON, +1 STR, −2 CHA2 classes",
      "Human—NoneAny class",
    ]);
    expect(rows().find((r) => r.text?.startsWith("Half-Elf"))!.text).toContain(
      "Needs CON 9",
    );

    close();
    open({ ...rules, races, raceMode: "asClass" });
    enterScores(["13", "8", "7", "15", "8", "11"]);
    expect(stepNames()).toHaveLength(5);
    expect(aside()).toContain("Classes (2/4)");
  });

  it("applies the race’s modifiers, then offers only the classes it allows", async () => {
    openSeparate();
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());
    act(() => radio("Half-Orc").click());
    expect(host.querySelector("aside")!.textContent).toContain(
      "Your scoresSTR 14 · CON 9 · CHA 9",
    );

    act(() => next().click());
    expect(rows().map((r) => r.text)).toEqual([
      "FighterSTR1d810th+5% from STR 14",
      "ThiefDEX1d48th+5% from DEX 15",
    ]);
    expect(host.textContent).not.toContain("can’t take");
    act(() => radio("Thief").click());
    await act(async () => next().click());
    expect(button("2RaceHalf-Orc")).toBeDefined();
    expect(button("3ClassThief · +5% XP")).toBeDefined();
  });

  it("offers every class but the race-as-class ones to a race without class limits", () => {
    openSeparate();
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Human").click());
    act(() => next().click());
    expect(rows().map((r) => r.text)).toEqual([
      "FighterSTR1d8+5% from STR 13",
      "ThiefDEX1d4+5% from DEX 15",
    ]);
  });

  it("offers classes outside the race’s limits when the GM lifts them", async () => {
    const gnome = race("Gnome", {
      classLimits: [{ classKey: "fighter", maxLevel: 6, npcOnly: false }],
    });
    open({ ...rules, races: [gnome], liftRaceClassLimits: true });
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    expect(rows().map((r) => r.text)).toEqual(["Gnome—None"]);
    act(() => radio("Gnome").click());
    act(() => next().click());
    expect(rows().map((r) => r.text)).toEqual([
      "FighterSTR1d86th+5% from STR 13",
      "ThiefDEX1d4—+5% from DEX 15",
    ]);
    expect(host.textContent).not.toContain("can’t take");
    act(() => radio("Thief").click());
    await act(async () => next().click());
    expect(currentStep()).toBe("4Details");
  });

  it("leaves out infravision and saves for a race item that sets neither", () => {
    openSeparate();
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Human").click());

    expect(aside()).toContain("Languages");
    expect(aside()).not.toContain("Infravision");
    expect(aside()).not.toContain("Saves");
  });

  it("won't offer a class item that has no level table", () => {
    open({
      ...rules,
      classes: [
        classItem("Bard", { maxLevel: 1, unusable: "has no level table" }),
      ],
    });
    enterScores(["13", "8", "7", "15", "8", "11"]);
    act(() => next().click());

    expect(rows()).toEqual([
      { text: "Bard——1d8Bard has no level table", disabled: true },
    ]);
  });

  it("shows the race item's description, abilities, classes and languages", async () => {
    openSeparate();
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Dwarf").click());

    await act(async () =>
      raceDetails.get("Compendium.races.Dwarf")!({
        description: "<p>Dwarves are stout.</p>",
        abilities: [
          {
            name: "Infravision",
            description: "<p>See in the dark.</p>",
            level: 1,
          },
          { name: "Resilience", description: "<p>Hardy folk.</p>", level: 3 },
        ],
      }),
    );
    const racePanel = () => host.querySelector("aside")!.textContent;
    expect(racePanel()).toContain("Dwarves are stout.");
    expect(racePanel()).toContain("Your scoresCON 11 · CHA 10");
    expect(racePanel()).toContain("cleric*8thFighter10thThief9th");
    expect(racePanel()).toContain("referee may allow this class for NPCs only");
    expect(racePanel()).toContain("Infravision60′");
    expect(racePanel()).toContain("Saves+3 vs poison, spells, wands (CON 11)");
    expect(racePanel()).toContain("Resiliencefrom 3rd level");
    const resilience = button("Resilience details")!;
    act(() => resilience.click());
    expect(
      document.getElementById(resilience.getAttribute("aria-controls")!)!
        .hidden,
    ).toBe(false);

    act(() => next().click());
    expect(rows().map((r) => r.text?.split("1d")[0])).toEqual([
      "FighterSTR",
      "ThiefDEX",
    ]);
    act(() => radio("Thief").click());
    const classPanel = host.querySelector(
      'aside[aria-label="Thief at first level"]',
    )!.textContent;
    expect(classPanel).toContain("Max level9th, as a dwarf");
    expect(classPanel).toContain("Saves+3 vs poison, spells, wands (CON 11)");
    expect(classPanel).toContain("Infravision60′");
    expect(classPanel).toContain("LanguagesCommon, Dwarvish, Gnomish");
  });
});

describe("CreationWizard details", () => {
  it("starts with the name of the character it was opened from", () => {
    open({ ...rules, startingName: "Wren Ashdown" });
    expect(titles.at(-1)).toBe("New Character: Wren Ashdown");
  });

  it("names the character, sets alignment and rolls hit points before Gear", async () => {
    open();
    await toDetails();
    expect(currentStep()).toBe("3Details");
    expect(host.textContent).toContain("Name your character to continue");

    expect(titles.at(-1)).toBe("New Character");
    typeField("Name", "Wren Ashdown");
    expect(titles.at(-1)).toBe("New Character: Wren Ashdown");
    expect(host.textContent).toContain("Choose an alignment to continue");
    choose("Neutral");
    expect(host.textContent).toContain(
      "Neutral beings believe in a balance between Law and Chaos.",
    );
    expect(host.textContent).toContain("Roll hit points to continue");
    expect(next().getAttribute("aria-disabled")).toBe("true");

    await pressAsync("Roll 1d4");
    expect(hitPointRolls).toEqual(["max(1d4 + -1, 1)"]);
    expect(hitPoints()).toBe("3");
    expect(host.textContent).toContain(
      "Rolled 1d4 for Thief, −1 for Constitution.",
    );
    expect(host.textContent).toContain("−1 vs magic (WIS 7)");
    expect(saves()).toEqual(["13", "14", "13", "16", "15"]);

    act(() => next().click());
    expect(currentStep()).toBe("4Gear");
    expect(button("3Details1st level · 3 hp")).toBeDefined();
  });

  it("keeps hit points editable, but not below 1", async () => {
    open();
    await toDetails();
    typeField("Name", "Wren");
    choose("Lawful");

    type("Hit points", "0");
    expect(host.textContent).toContain("Hit points start at 1");
    expect(next().getAttribute("aria-disabled")).toBe("true");

    type("Hit points", "5");
    expect(next().getAttribute("aria-disabled")).toBe("false");
  });

  it("takes saves, THAC0, XP and hit dice from the chosen level, up to the class maximum", async () => {
    open();
    await toDetails();
    await pressAsync("Roll 1d4");
    press("Raise level");
    press("Raise level");

    const stats = () =>
      [...host.querySelectorAll("h2")]
        .find((h) => h.textContent?.startsWith("Thief · level"))!
        .closest("aside")!.textContent;
    expect(stats()).toContain("Experience2,400 xp");
    expect(stats()).toContain("Next level3,600 xp");
    expect(stats()).toContain("Hit dice3d4");
    expect(stats()).toContain("THAC017 [+2]");
    expect(saves()).toEqual(["11", "12", "11", "14", "13"]);
    expect(hitPoints()).toBe("");
    await pressAsync("Roll 3d4");
    expect(hitPointRolls.at(-1)).toBe("max(3d4 + -3, 3)");

    for (let i = 0; i < 9; i++) press("Raise level");
    expect(stats()).toContain("Max level10th");
    expect(button("Raise level")!.getAttribute("aria-disabled")).toBe("true");
  });

  it("shows the attack bonus in place of THAC0 under ascending AC", async () => {
    open({ ...rules, ascendingAC: true });
    await toDetails();
    press("Raise level");
    press("Raise level");

    expect(aside()).toContain("Attack Bonus+2");
    expect(aside()).not.toContain("THAC0");
  });

  it("caps the level by race when race is separate", async () => {
    openSeparate();
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Dwarf").click());
    act(() => next().click());
    act(() => radio("Thief").click());
    await act(async () => next().click());

    expect(
      [...host.querySelectorAll("h2")].map((h) => h.textContent),
    ).toContain("Dwarf Thief · level 1");
    expect(host.textContent).toContain("Max level9th");
  });

  it("caps the level by class alone when the GM lifts race level limits", async () => {
    open({ ...rules, races, liftRaceLevelLimits: true });
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Dwarf").click());
    act(() => next().click());
    expect(host.querySelector("thead")!.textContent).not.toContain("Max level");
    act(() => radio("Thief").click());
    await act(async () => next().click());

    for (let i = 0; i < 9; i++) press("Raise level");
    expect(host.textContent).toContain("Max level10th");
    expect(button("Raise level")!.getAttribute("aria-disabled")).toBe("true");
  });

  it("starts 1st-level characters at maximum hit points under the house rule", async () => {
    open({ ...rules, maxHitPointsAtFirstLevel: true });
    await toDetails();
    expect(hitPoints()).toBe("8");
    expect(host.textContent).toContain(
      "Maximum of 1d4 for Thief, −1 for Constitution, by house rule.",
    );
    await pressAsync("Reroll 1d4");
    expect(hitPoints()).toBe("8");

    press("Raise level");
    expect(hitPoints()).toBe("");
  });
});

async function toGear(...gold: number[]) {
  goldRolls = gold.map((total) => ({ total, dice: [3, 3, 3] }));
  await toDetails();
  typeField("Name", "Wren");
  choose("Neutral");
  await pressAsync("Roll 1d4");
  await act(async () => next().click());
}

const tab = (name: string) =>
  buttons().find(
    (b) => b.getAttribute("role") === "tab" && b.textContent?.startsWith(name),
  )!;
const shopNames = () =>
  [...host.querySelectorAll("tbody tr")].map((row) =>
    row
      .querySelector('[aria-label^="Add "], [role="group"]')!
      .getAttribute("aria-label")!
      .replace(/^Add /, ""),
  );
const disabled = (name: string) =>
  button(name)!.getAttribute("aria-disabled") === "true";
const footer = () =>
  host.querySelector('[aria-label="Load and movement"]')!.textContent;

describe("CreationWizard gear", () => {
  it("rolls starting gold once before shopping, and lets an empty pack continue", async () => {
    open();
    await toGear(120);
    expect(currentStep()).toBe("4Gear");
    expect(host.textContent).toContain("Roll starting gold to continue");
    expect(host.textContent).toContain("Roll starting gold to open the shop");
    expect(disabled("Add Sword")).toBe(true);
    await pressAsync("Add Sword");
    expect(aside()).toContain("Pack0 items");

    await pressAsync("Roll starting gold");
    expect(host.textContent).not.toContain(
      "Roll starting gold to open the shop",
    );
    expect(goldFormulas).toEqual(["3d6 * 10"]);
    expect(aside()).toContain("Gold left120 of 120 gp");
    expect(button("Roll starting gold")).toBeUndefined();

    act(() => next().click());
    expect(button("4Gear0 items · 120 gp left")).toBeDefined();
  });

  it("starts on Weapons and searches within the chosen category", async () => {
    open();
    await toGear(120);
    expect(tab("Weapons").getAttribute("aria-selected")).toBe("true");
    expect(shopNames()).toEqual(["Dagger", "Sword"]);
    expect(host.textContent).toContain("1d8");

    act(() => tab("All").click());
    expect(shopNames()).toHaveLength(5);
    type("Search items", "ro");
    expect(shopNames()).toEqual(["Arrows (quiver of 20)", "Rope (50′)"]);
    act(() => tab("Armour").click());
    expect(shopNames()).toEqual([]);
    expect(host.textContent).toContain("Nothing matches “ro”.");
  });

  it("buys only what the gold covers, steps quantities and totals the pack", async () => {
    open();
    await toGear(25);
    await pressAsync("Roll starting gold");

    await pressAsync("Add Sword");
    await pressAsync("One more Sword");
    expect(aside()).toContain("Sword ×220 gp120 cn");
    expect(aside()).toContain("Gold left5 of 25 gp");
    expect(disabled("One more Sword")).toBe(true);
    act(() => tab("Armour").click());
    expect(disabled("Add Plate mail")).toBe(true);
    expect(host.textContent).toContain("Not enough gold");

    act(() => tab("Weapons").click());
    await pressAsync("One fewer Sword");
    await pressAsync("One fewer Sword");
    expect(button("Add Sword")).toBeDefined();
    expect(aside()).toContain("Nothing yet");
  });

  it("opens an item's sheet from its name", async () => {
    open();
    await toGear(120);
    act(() => button("Sword")!.click());
    expect(openedSheets).toEqual(["Compendium.gear.Sword"]);
  });

  it("shows OSE's load and movement for what's in the pack", async () => {
    open();
    await toGear(120);
    await pressAsync("Roll starting gold");
    act(() => tab("Armour").click());
    await pressAsync("Add Plate mail");

    expect(previewedCarts.at(-1)).toEqual([
      { uuid: "Compendium.gear.Plate mail", quantity: 1 },
    ]);
    expect(
      host.querySelector('[role="meter"]')!.getAttribute("aria-label"),
    ).toBe("Load 500 / 1600 cn");
    expect(footer()).toContain("Lightly encumbered");
    expect(footer()).toContain("Movement90′");
  });
});

async function toReview() {
  open();
  await toGear(25);
  await pressAsync("Roll starting gold");
  await pressAsync("Add Sword");
  await act(async () => next().click());
}

const createButton = () => button("Create Character")!;

describe("CreationWizard review", () => {
  it("reviews each step, then creates the character with its scores, class, gear and leftover gold", async () => {
    await toReview();
    expect(currentStep()).toBe("5Review");
    const text = host.textContent;
    expect(text).toContain("WrenThief · level 1");
    expect(text).toContain("AlignmentNeutral");
    expect(text).toContain("XP bonus+5% from DEX 15");
    expect(text).toContain("STR13+1");
    expect(text).toContain("LanguagesNeutral, Common");
    expect(text).toContain("HP3");
    expect(text).toContain("AC7");
    expect(previewedScores.at(-1)).toMatchObject({ dex: 15 });
    expect(text).toContain("Sword10 gp · 60 cn");
    expect(text).toContain("15 gp left of 25");

    await act(async () => createButton().click());
    expect(createdCharacters).toEqual([
      {
        name: "Wren",
        class: { uuid: "Compendium.classes.Thief", level: 1, xp: 0 },
        system: {
          scores: {
            str: { value: 13 },
            int: { value: 8 },
            wis: { value: 7 },
            dex: { value: 15 },
            con: { value: 8 },
            cha: { value: 11 },
          },
          details: { alignment: "Neutral" },
          hp: { value: 3, max: 3 },
        },
        gear: [{ uuid: "Compendium.gear.Sword", quantity: 1 }],
        gold: 15,
      },
    ]);
    expect(finished).toBe(true);
  });

  it("embeds the chosen race item with unmodified scores", async () => {
    openSeparate();
    goldRolls = [{ total: 30, dice: [1, 1, 1] }];
    enterScores(["13", "8", "7", "15", "10", "11"]);
    act(() => next().click());
    act(() => radio("Dwarf").click());
    act(() => next().click());
    act(() => radio("Thief").click());
    await act(async () => next().click());
    typeField("Name", "Brom");
    choose("Lawful");
    await pressAsync("Roll 1d4");
    await act(async () => next().click());
    await pressAsync("Roll starting gold");
    await act(async () => next().click());

    expect(host.textContent).toContain(
      "LanguagesCommon, Dwarvish, Gnomish, Lawful",
    );
    await act(async () => createButton().click());
    const [created] = createdCharacters;
    expect(created.class.uuid).toBe("Compendium.classes.Thief");
    expect(created.race?.source).toEqual({ name: "Dwarf", type: "race" });
    expect(created.system.scores).toMatchObject({
      con: { value: 10 },
      cha: { value: 11 },
    });
  });

  it("creates the character with the portrait chosen on Details or changed on Review", async () => {
    setWorld({ portraitUploads: false, portraitUploadPath: "" });
    vi.stubGlobal("foundry", {});
    const picked: ((path: string) => void)[] = [];
    vi.stubGlobal(
      "FilePicker",
      class {
        constructor({ callback }: { callback(path: string): void }) {
          picked.push(callback);
        }
        render() {}
      },
    );
    open();
    await toGear(25);
    await act(async () => button("Back")!.click());
    press("Choose portrait and token");
    press("Browse for a portrait and token image");
    act(() => picked[0]("heroes/wren.webp"));
    await pressAsync("Save");
    expect(
      button("Choose portrait and token")!.querySelector("img")!.src,
    ).toContain("heroes/wren.webp");

    await act(async () => next().click());
    await pressAsync("Roll starting gold");
    await act(async () => next().click());
    press("Choose portrait and token");
    press("Browse for a portrait and token image");
    act(() => picked[1]("heroes/wren-hooded.webp"));
    await pressAsync("Save");
    await act(async () => createButton().click());
    const chosen = { kind: "path", src: "heroes/wren-hooded.webp" };
    expect(createdCharacters[0]).toMatchObject({
      portrait: chosen,
      token: chosen,
    });
    vi.unstubAllGlobals();
  });

  it("offers no portrait to a user who can neither browse nor upload", async () => {
    setWorld(undefined, { canUpload: false, canBrowse: false });
    open();
    await toGear(25);
    await act(async () => button("Back")!.click());
    expect(host.textContent).toContain("Character Details");
    expect(button("Choose portrait and token")).toBeUndefined();
    vi.unstubAllGlobals();
  });

  it("stays on Review with the draft intact when creating fails", async () => {
    await toReview();
    creationSucceeds = false;

    await act(async () => createButton().click());
    expect(finished).toBe(false);
    expect(currentStep()).toBe("5Review");
    expect(host.textContent).toContain("Sword10 gp · 60 cn");
    expect(createButton().getAttribute("aria-disabled")).toBe("false");
  });
});
