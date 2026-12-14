import type { Page } from "@playwright/test";
import { test, expect } from "../fixtures";
import { actorGet, boxesOf, chatCount } from "../helpers";

async function openMonster(page: Page, name: string, system: object, width?: number) {
  const appId = await page.evaluate(
    async ({ monsterName, system, width }) => {
      const g = globalThis as any;
      if (!document.getElementById("__e2e_notif_css")) {
        const style = document.createElement("style");
        style.id = "__e2e_notif_css";
        style.textContent = "#notifications{pointer-events:none !important}";
        document.head.appendChild(style);
      }
      const actor = await g.Actor.create({
        name: monsterName,
        type: "monster",
        system,
        flags: { core: { sheetClass: "ose.OscMonsterSheet" } },
      });
      await actor.sheet.render(true);
      for (let i = 0; i < 60 && !(actor.sheet.element instanceof HTMLElement); i++)
        await new Promise((resolve) => setTimeout(resolve, 50));
      if (width) actor.sheet.setPosition({ width });
      return actor.sheet.element.id as string;
    },
    { monsterName: name, system, width },
  );
  return page.locator(`[id="${appId}"]`);
}

async function deleteMonster(page: Page, name: string) {
  await page.evaluate(async (monsterName) => {
    await (globalThis as any).game.actors.getName(monsterName)?.delete();
  }, name);
}

test.describe("monster sheet", () => {
  test("edits a value inline and rolls lair number appearing", async ({ gamePage }, testInfo) => {
    const name = `E2E Monster ${testInfo.testId}`;
    const sheet = await openMonster(gamePage, name, {
      details: { appearing: { d: "1d6", w: "2d10" } },
    });

    try {
      await sheet.getByRole("button", { name: /^Edit (Armour Class|AC)$/ }).click();
      await sheet.getByRole("textbox", { name: /^(Armour Class|AC)$/ }).fill("4");
      await gamePage.keyboard.press("Enter");
      await expect
        .poll(async () => [await actorGet(gamePage, name, "system.ac.value"), await actorGet(gamePage, name, "system.aac.value")])
        .toContainEqual(4);

      const before = await chatCount(gamePage);
      await sheet.getByRole("button", { name: "Roll Lair", exact: true }).click();
      await expect.poll(() => chatCount(gamePage), { timeout: 15_000 }).toBeGreaterThan(before);
    } finally {
      await deleteMonster(gamePage, name);
    }
  });

  test("keeps movement and saves inside the stat block at a narrow width", async ({ gamePage }, testInfo) => {
    const name = `E2E Narrow Monster ${testInfo.testId}`;
    const sheet = await openMonster(
      gamePage,
      name,
      {
        movement: { base: 30 },
        details: { movement: "30′ (10′) / 120′ (40′) swimming / 180′ (60′) flying" },
      },
      460,
    );

    try {
      const stats = sheet.getByRole("region", { name: "Statistics" });
      const texts = [
        stats.getByText("180′ (60′) flying"),
        stats.getByText("Paralysis", { exact: true }),
        stats.getByText("Spell", { exact: true }),
      ];
      for (const text of texts) await expect(text).toBeVisible();

      const [frame] = await boxesOf(stats);
      for (const text of texts) {
        const [box] = await boxesOf(text);
        expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
      }
    } finally {
      await deleteMonster(gamePage, name);
    }
  });
});
