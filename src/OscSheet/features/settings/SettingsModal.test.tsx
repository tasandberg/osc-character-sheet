// @vitest-environment jsdom
import { describe, it, expect, afterEach } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { SettingsModal } from "@features/settings/SettingsModal";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

describe("SettingsModal honest ammunition", () => {
  it("locks the preference on when the GM requires it", () => {
    (globalThis as { game?: unknown }).game = {
      settings: {
        get: (_ns: string, key: string) =>
          key === "requireHonestAmmunition" ? true : undefined,
        set: () => Promise.resolve(),
      },
    };
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(<SettingsModal open onClose={() => {}} />));

    const checkbox = [
      ...document.querySelectorAll<HTMLLabelElement>("label"),
    ]
      .find((label) => label.textContent?.includes("arrows or bolts"))
      ?.querySelector<HTMLInputElement>('input[type="checkbox"]');
    expect(checkbox?.checked).toBe(true);
    expect(checkbox?.disabled).toBe(true);
    expect(document.body.textContent).toContain("Required by the GM.");
    act(() => root.unmount());
  });
});
