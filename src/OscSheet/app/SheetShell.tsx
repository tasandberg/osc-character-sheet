import { useState } from "react";
import { Frame, Topbar, HeaderBand, Minibar, type TabItem } from "@layout";
import { useOscSheetContext } from "@app/context";
import { EditModal } from "@features/edit/EditModal";
import { EffectsModal } from "@features/effects/EffectsModal";
import { countEffects } from "@features/effects/effects";
import { PortraitImageDialog } from "@features/portraitImage/PortraitImageDialog";
import { SheetImageDrop } from "@features/portraitImage/SheetImageDrop";
import { usePortraitDrop } from "@features/portraitImage/usePortraitDrop";
import {
  actorPortraitImages,
  applyPortraitImage,
  portraitImageToast,
} from "@features/portraitImage/applyPortraitImage";
import type { PortraitImageDrop } from "@features/portraitImage/portraitImageState";
import { tabs, TabIds } from "@app/tabs";
import { selectTabCounts } from "@app/tabCounts";
import { WarningsStrip } from "@features/warnings/WarningsStrip";
import getLabel from "@src/util/getLabel";
import { hpUpdate } from "@domain/hp";
import { ActionsView, SavesExploration } from "@features/actions";
import { InventoryView } from "@features/inventory";
import { selectTopbar } from "@domain/topbar";
import { selectSaves } from "@features/actions/saves";
import { selectLoyalty, rollLoyalty } from "@features/actions/loyalty";
import { MetaEyebrow } from "@features/actions/MetaEyebrow";
import {
  selectExploration,
  rollExploration,
} from "@features/actions/exploration";
import {
  selectInventory,
  selectEncumbrance,
  selectWealth,
} from "@features/inventory/inventory";
import { useInventoryActions } from "@features/inventory/useInventoryActions";
import { showTokenVariantsPortraitPicker } from "@domain/tokenVariants";
import { selectAc } from "@domain/vitals";
import { selectHdParts, selectHitDice } from "@domain/classRules";
import { selectIdentity } from "@domain/identity";
import { usesAscendingAC } from "@domain/chat/targeting";
import { useToast } from "@ui/toastContext";
import type { OseItem } from "@domain/types";
import type { VitalsVM } from "@domain/vm-types";
import { selectAbilities } from "../features/actions/abilities";
import { useSetting } from "@src/OscSheet/settings";
import { isBlankCharacter } from "@features/creation/blankCharacter";
import { CreateCharacterCallout } from "@features/creation/CreateCharacterCallout";
import { creationWizardAvailable } from "@src/CreationWizard/support";

/**
 * Foundry-aware container: computes view-models, fills the Shell layout slots,
 * and mounts the Actions body (other tabs still render their legacy Content).
 */
export default function SheetShell() {
  const {
    actor,
    items: invItems,
    currentTab,
    setCurrentTab,
    updateActor,
    optimisticUpdate,
    canEdit,
  } = useOscSheetContext();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const [portraitImage, setPortraitImage] = useState<{
    drop?: PortraitImageDrop;
  } | null>(null);
  const portraitDropZone = usePortraitDrop({ enabled: canEdit });
  const creationWizard = useSetting("creationWizard");

  // Layout-slot props built inline from the actor (HeaderBand + Minibar share the shape).
  const { hp, aac, ac, movement } = actor.system;
  const identity = selectIdentity(actor);
  const retainer = selectLoyalty(actor);
  const isAscending = usesAscendingAC();
  const equippedArmor = invItems.filter(
    (i) => i.type === "armor" && i.system.equipped,
  ) as unknown as Item[];
  const vitals: VitalsVM = {
    hp: { value: hp.value, max: hp.max },
    ac: selectAc(aac, ac, equippedArmor, isAscending),
    moveBands: {
      encounter: Math.floor(movement.encounter),
      explore: Math.floor(movement.base),
      travel: Math.floor(movement.overland),
    },
  };
  // One encumbrance VM for both consumers — the header Move hover and the inventory
  // rates line must never disagree about the tier.
  const encumbrance = selectEncumbrance(actor, invItems as OseItem[]);
  // Read-only sheets get no HP stepper/input (undefined onSetHp → static value).
  const onSetHp = !canEdit
    ? undefined
    : (value: number) => {
        const next = Math.max(0, Math.min(vitals.hp.max, value));
        if (next === vitals.hp.value) return;
        const write = hpUpdate(actor, next);
        if (optimisticUpdate)
          optimisticUpdate("actor", { "system.hp.value": next }, () => updateActor(write));
        else void updateActor(write);
      };

  const onSetMaxHp = !canEdit
    ? undefined
    : (value: number) => {
        const update = { "system.hp.max": Math.max(1, value) };
        if (optimisticUpdate)
          optimisticUpdate("actor", update, () => updateActor(update));
        else void updateActor(update);
      };

  const inventoryActions = useInventoryActions();

  const visible = tabs(actor).filter((t) => !t.disabled);
  const counts = selectTabCounts(actor, invItems as OseItem[]);
  const items: TabItem[] = visible.map((t) => ({
    id: t.id,
    label: getLabel(t.label),
    icon: <span aria-hidden="true">{t.icon}</span>,
    count: counts[t.id] || undefined,
  }));

  const activeTab = visible.find((t) => t.id === currentTab) ?? visible[0];
  if (!activeTab) return null;

  return (
    <>
      <EditModal
        open={editOpen && canEdit}
        onClose={() => setEditOpen(false)}
      />
      <EffectsModal
        open={effectsOpen}
        onClose={() => setEffectsOpen(false)}
      />
      {portraitImage && canEdit && (
        <PortraitImageDialog
          current={actorPortraitImages(actor)}
          drop={portraitImage.drop}
          onClose={() => setPortraitImage(null)}
          onSave={async (state) => {
            const result = await applyPortraitImage(actor, state);
            const notice = portraitImageToast(result);
            if (notice) toast({ intent: "success", ...notice });
          }}
        />
      )}
      <SheetImageDrop
        zone={portraitDropZone}
        onImage={(image, target) =>
          setPortraitImage({ drop: { image, target } })
        }
      >
        <Frame
          nav={{
            tabs: items,
            active: activeTab.id,
            onSelect: (id) => {
              const next = visible.find((t) => t.id === id);
              if (next) setCurrentTab(next.id);
            },
          }}
          banner={
            <>
              {creationWizard &&
                canEdit &&
                isBlankCharacter(actor) &&
                creationWizardAvailable() && (
                  <CreateCharacterCallout actor={actor} />
                )}
              <WarningsStrip />
            </>
          }
          topbar={
            <Topbar
              vm={selectTopbar(actor)}
              canEdit={canEdit}
              onEdit={() => setEditOpen(true)}
              onLevelUpClass={(classItem) => actor.levelUp(classItem)}
            />
          }
          header={
            <HeaderBand
              identity={identity}
              onOpenItem={(id) => void actor.items.get(id)?.sheet?.render(true)}
              vitals={vitals}
              onSetHp={onSetHp}
              stats={
                <MetaEyebrow
                  moveBands={vitals.moveBands}
                  hitDice={selectHitDice(actor)}
                  hitDiceParts={selectHdParts(actor)}
                  onRollHitDice={
                    canEdit
                      ? (event) => actor.rollHitDice({ event })
                      : undefined
                  }
                  encumbrance={encumbrance}
                  retainer={retainer}
                  onRollLoyalty={(event) => rollLoyalty(actor, event)}
                  onSetWage={
                    canEdit
                      ? (wage) =>
                          void updateActor({ "system.retainer.wage": wage })
                      : undefined
                  }
                  onOpenEffects={() => setEffectsOpen(true)}
                  effectCount={countEffects(actor)}
                />
              }
              baseMaxHp={actor._source?.system?.hp?.max}
              onSetMaxHp={onSetMaxHp}
              // Intentionally gated on canEdit (= Foundry `sheet.isEditable`), not
              // raw actor.isOwner: a locked/compendium sheet legitimately shouldn't
              // expose write affordances even to an owner. Same rationale for the
              // inventory context-menu / Send gates.
              onPortraitClick={
                canEdit ? () => setPortraitImage({}) : undefined
              }
              onPortraitContextMenu={
                canEdit
                  ? () => showTokenVariantsPortraitPicker(actor)
                  : undefined
              }
              canEditPortrait={canEdit}
            />
          }
          minibar={
            <Minibar identity={identity} vitals={vitals} onSetHp={onSetHp} />
          }
          railExtra={
            <SavesExploration
              saves={selectSaves(actor)}
              abilities={selectAbilities(actor)}
              exploration={selectExploration(actor)}
              onRollSave={(key, event) => actor.rollSave(key, { event })}
              onRollExploration={(key, event) =>
                rollExploration(actor, key, event)
              }
              tabbed
            />
          }
        >
          {activeTab.id === TabIds.ACTIONS ? (
            <ActionsView actor={actor} />
          ) : activeTab.id === TabIds.INVENTORY ? (
            <InventoryView
              inventory={selectInventory(invItems as OseItem[])}
              encumbrance={encumbrance}
              wealth={selectWealth(invItems as OseItem[])}
              {...inventoryActions}
            />
          ) : (
            activeTab.Content && <activeTab.Content />
          )}
        </Frame>
      </SheetImageDrop>
    </>
  );
}
