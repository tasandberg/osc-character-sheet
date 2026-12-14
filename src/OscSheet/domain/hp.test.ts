import { describe, expect, it } from "vitest";
import { hpUpdate } from "./hp";

const withEffect = (source: number, bonus: number) => {
  const actor = {
    _source: { system: { hp: { value: source } } },
    system: { hp: { value: source + bonus } },
    apply(update: { "system.hp.value": number }) {
      actor._source.system.hp.value = update["system.hp.value"];
      actor.system.hp.value = update["system.hp.value"] + bonus;
    },
  };
  return actor;
};

describe("hpUpdate with an hp.value effect active", () => {
  it("lowers the shown HP by exactly the damage", () => {
    const actor = withEffect(19, 10);
    actor.apply(hpUpdate(actor, actor.system.hp.value - 3));
    expect(actor.system.hp.value).toBe(26);
  });

  it("shows the value entered, clamped to max", () => {
    const actor = withEffect(19, 10);
    actor.apply(hpUpdate(actor, 12, 30));
    expect(actor.system.hp.value).toBe(12);
    actor.apply(hpUpdate(actor, 99, 30));
    expect(actor.system.hp.value).toBe(30);
  });
});
