type HpActor = {
  system: { hp: { value: number | null } };
  _source?: { system?: { hp?: { value?: number | null } } };
};

export function hpUpdate(actor: HpActor, shown: number, max?: number | null) {
  const prepared = actor.system.hp.value ?? 0;
  const source = actor._source?.system?.hp?.value ?? prepared;
  const capped = max == null ? shown : Math.min(max, shown);
  const next = Math.max(0, capped);
  return { "system.hp.value": source + next - prepared };
}
