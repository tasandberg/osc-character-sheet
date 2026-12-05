// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { OscSheetContext } from "@app/context";
import { ActionsView } from "@features/actions/ActionsView";
import { ToastProvider } from "@ui/ToastHost";
import { raistlin } from "@src/OscSheet/__fixtures__/raistlin";
import type { OSEActor, OscSheetContextValue, OseItem } from "@domain/types";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const missileWeapon = (id: string, name: string) => ({
  _id: id,
  _source: {},
  name,
  img: "",
  type: "weapon",
  system: {
    bonus: 0,
    damage: "1d6",
    qualities: [],
    melee: false,
    missile: true,
    equipped: true,
  },
});

const quiver = (arrows = 20) => {
  const item = {
    _id: "quiver",
    name: "Arrow quiver",
    type: "item",
    system: { equipped: true, quantity: { value: arrows } },
    update: async (data: Record<string, number>) => {
      item.system.quantity.value = data["system.quantity.value"];
    },
  };
  return item as unknown as OseItem;
};

const quantityOf = (item: OseItem) =>
  (item.system as { quantity: { value: number } }).quantity.value;

const token = (id: string) => ({ id, name: id, document: { disposition: -1 } });

let container: HTMLDivElement;
let root: Root;
let actor: OSEActor & {
  rollAttack: ReturnType<typeof vi.fn>;
  targetAttack: ReturnType<typeof vi.fn>;
};

const stubSettings = (
  values: Record<string, unknown>,
  targets: unknown[] = [],
) => {
  (globalThis as { game?: unknown }).game = {
    i18n: { localize: (k: string) => k },
    user: { targets: new Set(targets) },
    settings: {
      get: (_ns: string, key: string) => values[key],
      set: () => Promise.resolve(),
    },
  };
};

function render(items: OseItem[]) {
  const weapons = [
    missileWeapon("bow", "Long bow"),
    missileWeapon("sling", "Sling"),
  ];
  actor = {
    ...raistlin,
    type: "character",
    system: { ...raistlin.system, weapons, spells: { enabled: false } },
    items: {
      contents: items,
      get: (id: string) => items.find((item) => item._id === id),
    },
    rollAttack: vi.fn().mockResolvedValue({}),
    targetAttack: vi.fn(),
  } as unknown as typeof actor;
  const ctx = {
    actor,
    items,
    canEdit: true,
  } as unknown as OscSheetContextValue;
  act(() =>
    root.render(
      <OscSheetContext.Provider value={ctx}>
        <ToastProvider>
          <ActionsView actor={actor} />
        </ToastProvider>
      </OscSheetContext.Provider>,
    ),
  );
}

const attackWith = async (name: string) => {
  const button = container.querySelector<HTMLButtonElement>(
    `[aria-label="Attack with ${name}"]`,
  )!;
  await act(async () => {
    button.click();
  });
};

const tooltips = () =>
  [...container.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent);

const toasts = () =>
  container.querySelector('[role="status"]')?.textContent ?? "";

beforeEach(() => {
  stubSettings({ honestAmmunition: true });
  Object.assign(globalThis, {
    Roll: class {
      total = 12;
      formula = "1d20";
      evaluate = async () => this;
      getTooltip = async () => "";
    },
    ChatMessage: { getSpeaker: () => ({}), create: async () => ({}) },
    foundry: { utils: { escapeHTML: (text: string) => text } },
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("honest ammunition", () => {
  it("refuses a bow attack without equipped arrows", async () => {
    render([]);
    await attackWith("Long bow");
    expect(toasts()).toContain("No arrows equipped");
    expect(actor.rollAttack).not.toHaveBeenCalled();
    expect(actor.targetAttack).not.toHaveBeenCalled();
  });

  it("spends an arrow from the quiver on attack", async () => {
    render([quiver()]);
    await attackWith("Long bow");
    expect(toasts()).toContain("19 left");
  });

  it("spends nothing when the roll dialog is cancelled", async () => {
    render([quiver()]);
    actor.rollAttack.mockResolvedValue(false);
    await attackWith("Long bow");
    expect(toasts()).not.toContain("left");
  });

  it("stops attacking targets once the last arrow is spent", async () => {
    stubSettings({ honestAmmunition: true }, [token("orc"), token("goblin")]);
    const arrows = quiver(1);
    render([arrows]);
    await attackWith("Long bow");
    expect(actor.rollAttack).toHaveBeenCalledTimes(1);
    expect(toasts()).toContain("No arrows equipped");
    expect(quantityOf(arrows)).toBe(0);
  });

  it("spends an arrow on a Hit roll", async () => {
    render([quiver()]);
    const hit = container.querySelector<HTMLButtonElement>(
      '[data-testid="weapon-hit-bow"]',
    )!;
    await act(async () => {
      hit.click();
      await new Promise((resolve) => setTimeout(resolve));
    });
    expect(toasts()).toContain("19 left");
  });

  it("lets a sling attack without ammunition", async () => {
    render([]);
    await attackWith("Sling");
    expect(toasts()).toBe("");
    expect(actor.targetAttack).toHaveBeenCalled();
  });

  it("attacks normally with a bow when the setting is off", async () => {
    stubSettings({ honestAmmunition: false });
    render([]);
    await attackWith("Long bow");
    expect(toasts()).toBe("");
    expect(actor.targetAttack).toHaveBeenCalled();
  });

  it("shows the arrows left in the quiver on the bow", () => {
    render([quiver(28)]);
    expect(tooltips()).toContain("28 arrows left");
  });

  it("shows when no arrows are equipped for the bow", () => {
    render([]);
    expect(tooltips()).toContain("No arrows equipped");
  });

  it("shows no ammunition count when the setting is off", () => {
    stubSettings({ honestAmmunition: false });
    render([quiver(28)]);
    expect(tooltips().join(" ")).not.toMatch(/arrows (left|equipped)/);
  });
});
