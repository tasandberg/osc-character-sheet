import { useRef } from "react";
import { ammoSupply, noAmmoLabel } from "@domain/ammo";
import type { OSEActor, OseItem } from "@domain/types";
import type { AttackVM } from "@domain/vm-types";
import { consumeToast } from "@features/inventory/consumeToast";
import { useToast } from "@ui/toastContext";

export type Shot = { spend: () => void; cancel: () => void };

export const untrackedShot: Shot = { spend: () => {}, cancel: () => {} };

const quantity = (item: OseItem | undefined) =>
  (item?.system as { quantity?: { value?: number } } | undefined)?.quantity
    ?.value ?? 0;

export function useAmmunition(actor: OSEActor, attacks: AttackVM[]) {
  const toast = useToast();
  const pending = useRef(new Map<string, number>());
  const writes = useRef<Promise<void>>(Promise.resolve());

  const hold = (id: string, by: number) => {
    const next = (pending.current.get(id) ?? 0) + by;
    if (next > 0) pending.current.set(id, next);
    else pending.current.delete(id);
  };
  const liveItem = (id: string) =>
    actor.items.get(id) as unknown as OseItem | undefined;

  const spendOne = (id: string) => {
    writes.current = writes.current
      .then(async () => {
        const item = liveItem(id);
        const from = quantity(item);
        if (!item || from <= 0) return;
        await item.update({ "system.quantity.value": from - 1 });
        const done = consumeToast(item.name ?? "ammunition", from, from - 1);
        if (done)
          toast({
            ...done,
            icon: <i className="fa-solid fa-circle-minus" aria-hidden="true" />,
          });
      })
      .catch(() => {})
      .finally(() => hold(id, -1));
  };

  const tracks = (weaponId: string) =>
    !!attacks.find((a) => a.itemId === weaponId)?.ammo;

  const nock = (weaponId: string, holdWhileRolling: boolean): Shot | null => {
    const row = attacks.find((a) => a.itemId === weaponId);
    if (!row?.ammo) return untrackedShot;
    const { kind } = row.ammo;
    const supply = ammoSupply(
      actor.items.contents as unknown as OseItem[],
      kind,
    );
    const id = supply.itemId;
    if (!id || supply.count - (pending.current.get(id) ?? 0) <= 0) {
      toast({
        intent: "warning",
        title: noAmmoLabel(kind),
        message: `Equip ${kind} to attack with ${row.name}`,
      });
      return null;
    }
    if (holdWhileRolling) hold(id, 1);
    return {
      spend: () => {
        if (!holdWhileRolling) hold(id, 1);
        spendOne(id);
      },
      cancel: () => {
        if (holdWhileRolling) hold(id, -1);
      },
    };
  };

  return { tracks, nock };
}
