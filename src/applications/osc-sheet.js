import OscSheetApp from "@src/OscSheet";
import { applyTheme, watchFoundryColorScheme } from "@src/OscSheet/theme";
import { MODULE_ID } from "@src/OscSheet/domain/flags";
import { applyFontScale } from "@src/OscSheet/fontScale";
import { sheetFontScale, sheetTheme } from "@src/OscSheet/appearance";
import {
  getSettingsSnapshot,
  settingRegistrations,
} from "@src/OscSheet/settings";
import { watchPortraitUploadFolder } from "@src/OscSheet/features/portraitImage/uploadFolder";
import {
  alignedMenuLeft,
  findTweaksSheetEntry,
} from "@src/applications/header-controls";
import { canUserViewFullSheet } from "@src/OscSheet/domain/ownership";
import { droppedItemData, folderEntries } from "@src/applications/dropFolder";
import { findSystemDropHandler, isGrantingDrop } from "@src/applications/classDrop";
import { dropAbilityOnGroup } from "@src/applications/abilityDrop";

import { ReactActorSheetV2 } from "foundry-vtt-react";

class OscSheet extends ReactActorSheetV2 {
  reactApp = OscSheetApp;
  static sheetKind = "character";
  static DEFAULT_OPTIONS = {
    window: {
      title: "OSC Character Sheet",
      minimizable: true,
      resizable: true,
      controls: [
        {
          // OSE's Tweaks — same icon/i18n/gating as the v1 sheet's button.
          action: "configureTweaks",
          icon: "fas fa-code",
          label: "OSE.dialog.tweaks",
          ownership: "OWNER",
          visible: function () {
            return this.isEditable && !!OscSheet.#tweaksSheetEntry(this.document);
          },
        },
      ],
    },
    tag: "div",
    classes: ["osc-sheet"],
    position: {
      width: 550,
      height: 750,
    },
    actions: {
      editImage: OscSheet.#onEditImage,
      configureTweaks: OscSheet.#onConfigureTweaks,
    },
  };

  static registerSettings() {
    const openSheets = () =>
      [...foundry.applications.instances.values()].filter(
        (app) => app instanceof OscSheet
      );
    const rerender = () => {
      for (const app of openSheets()) app.render();
    };
    for (const { key, data } of settingRegistrations(rerender)) {
      game.settings.register(MODULE_ID, key, data);
    }
    watchPortraitUploadFolder();
    watchFoundryColorScheme(() => {
      for (const app of openSheets()) if (app.element) app.applyAppearance();
    });
  }

  applyAppearance() {
    const settings = getSettingsSnapshot();
    const kind = this.constructor.sheetKind;
    applyTheme(this.element, sheetTheme(kind, settings));
    applyFontScale(this.element, sheetFontScale(kind, settings));
  }

  // Local builds append the branch they were built FROM, so a stale dist is
  // obvious in the titlebar. Empty in CI, so released builds keep a clean title.
  get title() {
    return __BUILD_STAMP__ ? `${super.title} — ${__BUILD_STAMP__}` : super.title;
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.applyAppearance();
    // Accent by kind: retainers/hirelings (system.retainer.enabled) go teal;
    // everyone else keeps the brass --gold. See styles.scss [data-kind].
    this.element.dataset.kind = this.document?.system?.retainer?.enabled
      ? "hireling"
      : "pc";
    this.#injectCharacterBuilder();
  }

  // OSR Character Builder normally decorates the OSE sheet via the v1
  // `renderActorSheet` hook — which ApplicationV2 sheets never fire. We can't
  // re-emit that hook globally: other v1-hook modules (osr-item-shop, …) also
  // listen and throw on our ApplicationV2/synthetic args. Instead we replicate
  // just OSRCB's portrait icon and drive its own public API (`window.OSRCB.util`)
  // on click. Gated on the module being active and its own new-character
  // condition (`scores.str.value === 0`). No-ops cleanly otherwise.
  #injectCharacterBuilder() {
    if (!game.modules.get("osr-character-builder")?.active) return;
    requestAnimationFrame(() => {
      const root = this.element;
      if (!root?.isConnected) return;
      const wrap = root.querySelector(".osc-portrait-wrap");
      if (!wrap) return;
      // Re-rendered each pass; drop any prior icon so it can't stack.
      wrap.querySelector(":scope > .modifiers-btn")?.remove();
      const actor = this.document;
      if (actor?.system?.scores?.str?.value !== 0) return;

      const mount = document.createElement("div");
      mount.className = "modifiers-btn";
      const btn = document.createElement("a");
      btn.className = "osr-icon osr-choose-class";
      btn.title = "Character Builder";
      btn.innerHTML = `<i class="fas fa-user-shield"></i>`;
      btn.addEventListener("click", () => {
        const OSRCB = globalThis.OSRCB;
        if (!OSRCB?.util?.renderCharacterBuilder) return;
        const dataObj = OSRCB.util.mergeClassOptions();
        OSRCB.util.renderCharacterBuilder(actor, dataObj);
      });
      mount.appendChild(btn);
      wrap.appendChild(mount);
    });
  }

  // v14 only (v13's in-frame dropdown never calls this): runs when OUR ⋮ menu
  // opens, so we can nudge core's popover leftward without touching other apps.
  *_headerControlContextEntries() {
    yield* super._headerControlContextEntries();
    this.#alignControlsMenu();
  }

  // Core positions after onOpen → poll a few frames; only `left` is ours.
  #alignControlsMenu(frames = 10) {
    const toggle = this.element?.querySelector(
      '.header-control[data-action="toggleControls"]'
    );
    if (!toggle) return;
    const attempt = (remaining) => {
      if (ui.context?.target !== toggle) return; // not our menu anymore
      const menu = ui.context.element;
      if (!menu?.isConnected || !menu.style.left) {
        if (remaining > 0)
          requestAnimationFrame(() => attempt(remaining - 1));
        return;
      }
      const left = alignedMenuLeft(
        toggle.getBoundingClientRect().right,
        menu.getBoundingClientRect().width
      );
      menu.style.left = `${left}px`;
    };
    requestAnimationFrame(() => attempt(frames));
  }

  async _onDropItem(event, item) {
    const handler =
      isGrantingDrop(this.actor, item) &&
      findSystemDropHandler(
        Object.values(CONFIG.Actor?.sheetClasses?.[this.actor.type] ?? {}),
        game.system.id
      );
    if (handler) return handler.call(this, event, item);
    const regrouped =
      this.actor.isOwner &&
      dropAbilityOnGroup(this.actor, event, item, (data) =>
        Item.implementation.create(data, { parent: this.actor, keepId: true })
      );
    if (regrouped) return regrouped;
    return super._onDropItem(event, item);
  }

  async _onDropFolder(_event, folder) {
    if (!this.actor.isOwner || folder.type !== "Item") return null;
    const items = await Promise.all(
      folderEntries(folder).map((entry) => fromUuid(entry.uuid))
    );
    const data = droppedItemData(items.filter(Boolean), (item, options) =>
      game.items.fromCompendium(item, options)
    );
    if (!data.length) return null;
    await this.actor.createEmbeddedDocuments("Item", data);
    return folder;
  }

  static #tweaksSheetEntry(actor) {
    return findTweaksSheetEntry(
      Object.values(CONFIG.Actor?.sheetClasses?.[actor?.type] ?? {})
    );
  }

  _render(force) {
    return this.render({ force });
  }

  // OSE exposes no Tweaks API: run its V2 static action, else the v1 handler headless.
  static #onConfigureTweaks() {
    const entry = OscSheet.#tweaksSheetEntry(this.document);
    try {
      if (typeof entry.cls._onConfigureActor === "function") {
        entry.cls._onConfigureActor.call(this);
        return;
      }
      const { top, left, width } = this.position;
      const sheet = new entry.cls(this.document, { top, left, width });
      sheet._onConfigureActor(new Event("click"));
    } catch (err) {
      ui.notifications?.warn("Couldn't open the OSE Tweaks dialog.");
      console.error("osc-character-sheet | Tweaks invocation failed", err);
    }
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    // You can add additional context data here if needed
    context.rootId = this.rootId;
    // Published on every render (initialProps only reach React at mount), so the
    // sheet re-derives its edit gate when ownership changes while it's open.
    context.isEditable = this.isEditable;
    context.canViewFullSheet = canUserViewFullSheet(this.document, game.user);
    context.initialProps = {
      actor: context.document,
      source: context.source,
      contextConnector: this.contextConnector,
      // Foundry's authoritative edit gate (ownership + lock/compendium state).
      // React falls back to actor.isOwner when this is absent (tests).
      isEditable: this.isEditable,
      canViewFullSheet: context.canViewFullSheet,
    };
    return context;
  }

  static async #onEditImage(e, target) {
    if (target.nodeName !== "IMG") {
      throw new Error(
        "The editImage action is available only for IMG elements."
      );
    }
    const attr = target.dataset.edit;
    const current = foundry.utils.getProperty(this.document._source, attr);
    const defaultArtwork =
      this.document.constructor.getDefaultArtwork?.(this.document._source) ??
      {};
    const defaultImage = foundry.utils.getProperty(defaultArtwork, attr);
    const fp = new foundry.applications.apps.FilePicker.implementation({
      current,
      type: "image",
      redirectToRoot: defaultImage ? [defaultImage] : [],
      callback: (path) => {
        console.log("Selected image path:", attr, path);
        this.document.update({ [attr]: path });
      },
      position: {
        top: this.position.top + 40,
        left: this.position.left + 10,
      },
    });
    await fp.browse();
  }
}

// Pin the class name: Foundry registers sheets by it (`ose.OscSheet`), so
// minification mangling it would break registration and pinned sheetClass flags.
Object.defineProperty(OscSheet, "name", { value: "OscSheet" });

export default OscSheet;
