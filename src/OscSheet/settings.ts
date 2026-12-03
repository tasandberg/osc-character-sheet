// The single source of truth for every sheet preference is its Foundry setting
// under `<MODULE_ID>.<key>`. Each one's onChange re-renders every sheet, and
// osc-sheet.js `_onRender` applies the visual ones to each *window* element
// (this.element). Controls therefore flip the SETTING — not a DOM attribute on
// the inner app, which the window's setting-driven attributes would just
// override by inheritance.
import { useCallback, useSyncExternalStore } from "react";
import { MODULE_ID } from "@domain/flags";
import { resolveFontScale } from "@src/OscSheet/fontScale";
import { resolveThemeSetting } from "@src/OscSheet/theme";
import {
  resolveMonsterFontScale,
  resolveMonsterTheme,
  SAME_AS_CHARACTER_SHEET,
} from "@src/OscSheet/appearance";
import { creationWizardSupported } from "@src/CreationWizard/support";
import { resolveCustomScoreMethods } from "@src/CreationWizard/scores/scoresDraft";

type SettingScope = "world" | "user";

type SettingDefinition<T> = {
  readonly name: string;
  readonly hint: string;
  readonly scope: SettingScope;
  readonly config: boolean;
  readonly type: typeof String | typeof Boolean | typeof Array;
  readonly choices?: Readonly<Record<string, string>>;
  readonly filePicker?: "folder";
  readonly requires?: () => boolean;
  readonly default: T;
  readonly resolve: (value: unknown) => T;
};

const resolveBoolean =
  (fallback: boolean) =>
  (value: unknown): boolean =>
    typeof value === "boolean" ? value : fallback;

const resolveString =
  (fallback: string) =>
  (value: unknown): string =>
    typeof value === "string" ? value : fallback;

export const SETTINGS = {
  theme: {
    name: "Sheet theme",
    hint: "Color theme for the OSC Character Sheet. System follows Foundry's color scheme.",
    scope: "user",
    config: true,
    type: String,
    choices: { system: "System", dark: "Dark", cream: "Light" },
    default: "system",
    resolve: resolveThemeSetting,
  },
  disableMemorization: {
    name: "Disable spell memorization",
    hint: "Casters may cast any known spell while spell slots remain for its level, and favorite spells for the Actions tab (fits spell-point / free-casting tables).",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    resolve: resolveBoolean(false),
  },
  promptForTarget: {
    name: "Prompt for target",
    hint: "Ask players to pick a target when they roll Hit, Damage or Attack from the attacks list without one.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    resolve: resolveBoolean(false),
  },
  requireHonestAmmunition: {
    name: "Require honest ammunition",
    hint: "Bows and crossbows need equipped arrows or bolts to attack, and spend one per roll, for every player.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    resolve: resolveBoolean(false),
  },
  honestAmmunition: {
    name: "Honest ammunition",
    hint: "Bows and crossbows need equipped arrows or bolts to attack, and spend one per roll.",
    scope: "user",
    config: true,
    type: Boolean,
    default: false,
    resolve: resolveBoolean(false),
  },
  fontScale: {
    name: "Sheet font size",
    hint: "Scales all sheet text up for readability.",
    scope: "user",
    config: true,
    type: String,
    choices: { compact: "Compact", medium: "Medium", large: "Large" },
    default: "medium",
    resolve: resolveFontScale,
  },
  monsterTheme: {
    name: "Monster sheet theme",
    hint: "Color theme for the OSC Monster Sheet.",
    scope: "user",
    config: true,
    type: String,
    choices: {
      [SAME_AS_CHARACTER_SHEET]: "Same as character sheet",
      system: "System",
      dark: "Dark",
      cream: "Light",
    },
    default: SAME_AS_CHARACTER_SHEET,
    resolve: resolveMonsterTheme,
  },
  monsterFontScale: {
    name: "Monster sheet font size",
    hint: "Scales monster sheet text up for readability.",
    scope: "user",
    config: true,
    type: String,
    choices: {
      [SAME_AS_CHARACTER_SHEET]: "Same as character sheet",
      compact: "Compact",
      medium: "Medium",
      large: "Large",
    },
    default: SAME_AS_CHARACTER_SHEET,
    resolve: resolveMonsterFontScale,
  },
  showSpellImages: {
    name: "Show spell images",
    hint: "Show spell icons in the spell list.",
    scope: "user",
    config: true,
    type: Boolean,
    default: true,
    resolve: resolveBoolean(true),
  },
  creationWizard: {
    name: "Character creation wizard",
    hint: "Show a New Character button in the Actors sidebar and a Create Character prompt on blank character sheets. Needs class items, from an enabled compendium module or the world's Items.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  maxHitPointsAtFirstLevel: {
    name: "Maximum hit points at 1st level",
    hint: "Characters made at 1st level in the creation wizard start with the most hit points their Hit Die allows.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  raceMode: {
    name: "Race and class",
    hint: "How the creation wizard handles race. Separate adds a Race step before Class; race as class offers demihumans as classes. Only matters when the world has race items.",
    scope: "world",
    config: true,
    type: String,
    choices: {
      separate: "Separate race and class",
      asClass: "Race as class",
    },
    default: "separate",
    requires: creationWizardSupported,
    resolve: (value: unknown): "separate" | "asClass" =>
      value === "asClass" ? "asClass" : "separate",
  },
  liftRaceClassLimits: {
    name: "Any class for any race",
    hint: "Lifts the race restrictions on class in the creation wizard, so any race may take any class.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  liftRaceLevelLimits: {
    name: "No race level limits",
    hint: "Lifts the race maximum levels in the creation wizard, so characters can start at any level their class reaches.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  allowScoresInOrder: {
    name: "Allow 3d6 down the line",
    hint: "Players may roll ability scores 3d6 down the line, STR to CHA, in the creation wizard.",
    scope: "world",
    config: true,
    type: Boolean,
    default: true,
    requires: creationWizardSupported,
    resolve: resolveBoolean(true),
  },
  allowScoresArrange: {
    name: "Allow 3d6 and arrange",
    hint: "Players may roll six totals and assign them to abilities in the creation wizard.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  allowScoresManual: {
    name: "Allow manual score entry",
    hint: "Players may type in ability scores rolled at the table in the creation wizard.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    requires: creationWizardSupported,
    resolve: resolveBoolean(false),
  },
  customScoreMethods: {
    name: "Custom roll methods",
    hint: "Extra ability score roll methods offered in the creation wizard.",
    scope: "world",
    config: false,
    type: Array,
    default: [],
    resolve: resolveCustomScoreMethods,
  },
  portraitUploads: {
    name: "Portrait image uploads",
    hint: "Let players drop image files onto a sheet portrait to upload them as portrait or token art.",
    scope: "world",
    config: true,
    type: Boolean,
    default: false,
    resolve: resolveBoolean(false),
  },
  portraitUploadPath: {
    name: "Portrait upload folder",
    hint: "Folder that dropped portrait images upload to.",
    scope: "world",
    config: true,
    type: String,
    filePicker: "folder",
    default: "",
    resolve: resolveString(""),
  },
} as const satisfies Record<string, SettingDefinition<unknown>>;

const worldPortraitUploadPath = (): string => {
  const worldId = (
    globalThis as unknown as { game?: { world?: { id?: string } } }
  ).game?.world?.id;
  return worldId ? `worlds/${worldId}/${MODULE_ID}/portraits` : "";
};

const registrationDefault = (key: SettingKey): unknown =>
  key === "portraitUploadPath"
    ? worldPortraitUploadPath()
    : SETTINGS[key].default;

export type SettingKey = keyof typeof SETTINGS;
export type SettingValue<K extends SettingKey> = ReturnType<
  (typeof SETTINGS)[K]["resolve"]
>;

type GameSettings = {
  get(namespace: string, key: string): unknown;
  set(namespace: string, key: string, value: unknown): Promise<unknown>;
};

const gameSettings = (): GameSettings | undefined =>
  (globalThis as unknown as { game?: { settings?: GameSettings } }).game
    ?.settings;

/** Coerced to the setting's declared type; falls back to its default outside
 *  Foundry (tests) and for anything unrecognized. */
export function getSetting<K extends SettingKey>(key: K): SettingValue<K> {
  const resolve = SETTINGS[key].resolve as (value: unknown) => SettingValue<K>;
  try {
    return resolve(gameSettings()?.get(MODULE_ID, key));
  } catch {
    return resolve(undefined);
  }
}

/** The setting's onChange re-renders sheets. No-ops outside Foundry (tests). */
export function setSetting<K extends SettingKey>(
  key: K,
  value: SettingValue<K>,
): void {
  void gameSettings()?.set(MODULE_ID, key, value);
}

export type OscSettings = { readonly [K in SettingKey]: SettingValue<K> };

type SettingsListener = () => void;

const SETTING_KEYS = Object.keys(SETTINGS) as SettingKey[];

const allListeners = new Set<SettingsListener>();
const keyListeners = new Map<SettingKey, Set<SettingsListener>>();

let snapshot: OscSettings | null = null;

function readSettings(): OscSettings {
  const next = {} as Record<SettingKey, unknown>;
  for (const key of SETTING_KEYS) next[key] = getSetting(key);
  return next as OscSettings;
}

export function getSettingsSnapshot(): OscSettings {
  const next = readSettings();
  const current = snapshot;
  if (current && SETTING_KEYS.every((key) => current[key] === next[key]))
    return current;
  snapshot = next;
  return next;
}

export function subscribeToSettings(listener: SettingsListener): () => void {
  allListeners.add(listener);
  return () => {
    allListeners.delete(listener);
  };
}

export function subscribeToSetting(
  key: SettingKey,
  listener: SettingsListener,
): () => void {
  const listeners = keyListeners.get(key) ?? new Set<SettingsListener>();
  keyListeners.set(key, listeners);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function notifySettingChanged(key: SettingKey): void {
  for (const listener of [...(keyListeners.get(key) ?? [])]) listener();
  for (const listener of [...allListeners]) listener();
}

export function useOscSettings(): OscSettings {
  return useSyncExternalStore(
    subscribeToSettings,
    getSettingsSnapshot,
    getSettingsSnapshot,
  );
}

export function useSetting<K extends SettingKey>(key: K): SettingValue<K> {
  const subscribe = useCallback(
    (listener: SettingsListener) => subscribeToSetting(key, listener),
    [key],
  );
  const read = useCallback(() => getSetting(key), [key]);
  return useSyncExternalStore(subscribe, read, read);
}

export function useHonestAmmunition(): boolean {
  const required = useSetting("requireHonestAmmunition");
  const chosen = useSetting("honestAmmunition");
  return required || chosen;
}

export type SettingRegistration = Omit<
  SettingDefinition<unknown>,
  "resolve"
> & {
  readonly onChange: () => void;
};

export function settingRegistrations(
  onChange: () => void,
): { key: SettingKey; data: SettingRegistration }[] {
  const defs: Record<SettingKey, SettingDefinition<unknown>> = SETTINGS;
  return (Object.keys(defs) as SettingKey[]).map((key) => {
    const { name, hint, scope, config, type, choices, filePicker, requires } =
      defs[key];
    return {
      key,
      data: {
        name,
        hint,
        scope,
        config: config && (requires?.() ?? true),
        type,
        default: registrationDefault(key),
        onChange: () => {
          notifySettingChanged(key);
          onChange();
        },
        ...(choices ? { choices } : {}),
        ...(filePicker ? { filePicker } : {}),
      },
    };
  });
}
