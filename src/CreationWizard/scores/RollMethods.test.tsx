// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useOscSettings } from "@src/OscSheet/settings";
import { stubLiveSettingsAsGM } from "../__fixtures__/liveSettings";
import { settingRules } from "../foundryRules";
import type { CreationRules } from "../rules";
import { WizardSettings } from "../WizardSettings";
import { ScoresStep } from "./ScoresStep";
import { emptyScoresDraft } from "./scoresDraft";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;

const staticRules: Partial<CreationRules> = {
  classes: [],
  races: [],
  modifiers: () => ({}),
  xpBonus: () => 0,
  rollScore: async () => ({ total: 10, dice: [3, 3, 4] }),
};

function Wizard() {
  const settings = useOscSettings();
  const [draft, setDraft] = useState(() => emptyScoresDraft());
  return (
    <div className="osc-sheet-app">
      <ScoresStep
        draft={draft}
        rules={{ ...staticRules, ...settingRules(settings) } as CreationRules}
        onChange={setDraft}
      />
      <WizardSettings open onClose={() => {}} />
    </div>
  );
}

beforeEach(() => {
  stubLiveSettingsAsGM();
  vi.stubGlobal("Roll", { validate: (formula: string) => formula === "3d6" });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root.render(<Wizard />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const button = (name: string) =>
  [...host.querySelectorAll("button")].find(
    (b) =>
      b.getAttribute("aria-label") === name || b.textContent?.trim() === name,
  )!;
const pressAsync = (name: string) =>
  act(async () => {
    button(name).click();
  });
const checkboxes = () =>
  [...host.querySelectorAll<HTMLInputElement>("input[type=checkbox]")].map(
    (input) => ({ input, label: input.closest("label")!.textContent }),
  );
const checkbox = (label: string) =>
  checkboxes().find((box) => box.label === label)!.input;
const toggle = (label: string) => act(() => checkbox(label).click());
const alerts = () =>
  [...host.querySelectorAll('[role="alert"]')].map((el) => el.textContent);

function type(label: string, value: string) {
  const input = [...host.querySelectorAll("label")].find(
    (element) => element.textContent === label,
  )!.control as HTMLInputElement;
  const setValue = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value",
  )!.set!;
  act(() => {
    setValue.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("Roll methods", () => {
  it("stays open while the offered methods go from one to two and back", () => {
    toggle("3d6 and arrange");
    expect(
      host.querySelector('[role=radiogroup][aria-label="Roll method"]'),
    ).not.toBeNull();
    expect(button("Add")).toBeDefined();

    toggle("3d6 and arrange");
    expect(
      host.querySelector('[role=radiogroup][aria-label="Roll method"]'),
    ).toBeNull();
    expect(button("Add")).toBeDefined();
  });

  it("keeps the last offered method ticked and says one is required", () => {
    toggle("3d6 down the line");
    expect(checkbox("3d6 down the line").checked).toBe(true);
    expect(alerts()).toEqual(["At least one roll method is required"]);
  });

  it("adds nothing when the formula is invalid or the method is already listed", async () => {
    const offered = checkboxes().map((box) => box.label);
    expect(button("Add").disabled).toBe(true);
    type("Formula", "lots of dice");
    await pressAsync("Add");
    expect(alerts()[0]).toContain("roll formula");

    type("Formula", "3d6");
    await pressAsync("Add");
    expect(alerts()).toEqual(["That roll method is already listed"]);
    expect(checkboxes().map((box) => box.label)).toEqual(offered);
  });
});

describe("Wizard settings", () => {
  it("moves between sections with the arrow keys", () => {
    const tabs = () => [...host.querySelectorAll<HTMLElement>("[role=tab]")];
    const selected = () =>
      tabs().find((tab) => tab.getAttribute("aria-selected") === "true")!;
    const key = (name: string) =>
      act(() => {
        document.activeElement!.dispatchEvent(
          new KeyboardEvent("keydown", { key: name, bubbles: true }),
        );
      });

    act(() => tabs()[0].focus());
    key("ArrowDown");
    expect(document.activeElement).toBe(selected());
    expect(selected().textContent).toBe("Hit points");
    expect(host.querySelector("[role=tabpanel]")!.textContent).toContain(
      "Maximum hit points at 1st level",
    );

    key("ArrowDown");
    key("ArrowDown");
    key("ArrowDown");
    expect(selected().textContent).toBe("Ability scores");
  });
});
