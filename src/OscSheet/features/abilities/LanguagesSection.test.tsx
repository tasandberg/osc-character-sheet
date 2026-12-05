// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import OscSheetProvider from "@app/OscSheetProvider";
import type { OSEActor } from "@domain/types";
import { LanguagesSection } from "./LanguagesSection";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const g = globalThis as Record<string, unknown>;
g.foundry = { utils: { debounce: (fn: unknown) => fn } };
g.game = {
  system: { id: "ose" },
  user: { isGM: true },
  i18n: { localize: (key: string) => key },
};
g.CONFIG = { OSE: { languages: ["Common", "Dwarvish", "Elvish", "Gnomish"] } };

const makeActor = (languages: string[]) => {
  const actor = {
    id: "self",
    name: "Test",
    img: "",
    system: { languages: { value: languages }, scores: {} },
    items: { contents: [] },
    update: vi.fn(async () => actor),
  };
  return actor as unknown as OSEActor;
};

let container: HTMLDivElement;
let root: Root;
const connector = { onUpdate: () => {}, tearDown: () => {} } as never;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Adding a language", () => {
  it("lists the unknown languages and adds the one picked", async () => {
    const actor = makeActor(["Common"]);
    await act(async () =>
      root.render(
        <OscSheetProvider
          initialActor={actor}
          source={actor}
          contextConnector={connector}
          canEdit
          canViewFullSheet
        >
          <LanguagesSection editing />
        </OscSheetProvider>,
      ),
    );

    act(() =>
      container.querySelector<HTMLInputElement>('[role="combobox"]')!.focus(),
    );
    const options = Array.from(
      document.querySelectorAll<HTMLElement>('[role="option"]'),
    );
    expect(options.map((o) => o.textContent)).toEqual([
      "Dwarvish",
      "Elvish",
      "Gnomish",
    ]);

    await act(async () => {
      options[1].dispatchEvent(
        new MouseEvent("pointerdown", { bubbles: true, button: 0 }),
      );
    });

    expect(actor.update).toHaveBeenCalledWith({
      "system.languages.value": ["Common", "Elvish"],
    });
  });
});
