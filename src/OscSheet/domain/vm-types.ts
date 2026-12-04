import type {
  AttackKind,
  OSESave,
  OseClassItem,
  OseSpell,
} from "@domain/types";
import type { AttackTerm } from "@domain/attackMath";

export interface IdentityVM {
  name: string;
  img: string;
  classLabel: string;
  classLevels: string;
  classes?: { id: string; label: string }[];
  race?: string;
  raceId?: string;
  level: number;
  alignment: string;
  title: string;
  isRetainer: boolean;
  wage: string;
}

/** The three OSE movement rates: ft/round · ft/turn · miles/day. */
export interface MoveBands {
  encounter: number;
  explore: number;
  travel: number;
}

export interface VitalsVM {
  hp: { value: number; max: number };
  /** Resolved AC for display: value matching the ascendingAC setting + the mode. */
  ac: { value: number; ascending: boolean; parts?: AcPart[] };
  /** Movement bands for the MOVE pill popover (per-round / per-turn / per-day). */
  moveBands: MoveBands;
}

export interface AbilityDetailVM {
  labelKey: string;
  value: string;
  localizeValue?: boolean;
}

export interface AcPart {
  label: string;
  value: string;
}

export interface ScoreContribution {
  id: string;
  name: string;
  type: string;
  amount: string;
}

export interface AbilityVM {
  key: string;
  label: string;
  nameKey: string;
  value: number;
  mod: number;
  modLabel: string;
  details: AbilityDetailVM[];
  breakdown?: { base: number; contributions: ScoreContribution[] };
}

export interface LoyaltyVM {
  label: string;
  fullLabel: string;
  value: number | null;
  wage: string;
}

/** A clickable roll: what to show on the pill, the dice formula, and chat flavour. */
export interface RollSpec {
  /** Display label, e.g. "1d20 +1(str)" or "1d8". */
  label: string;
  /** Foundry roll formula, e.g. "1d20+1". */
  formula: string;
  /** Chat-message flavour. */
  flavor: string;
  /** Roll kind — drives the Vellum chat card (hit → AC compare, damage → apply button). */
  kind?: "hit" | "damage";
  /** Weapon name, for the chat card header. */
  weapon?: string;
  weaponId?: string;
  img?: string;
  terms?: AttackTerm[];
}

/** One attack mode (melee or missile) of a weapon: its hit/damage rolls + displays. */
export interface AttackMode {
  kind: AttackKind;
  kindLabel: string;
  /** To-hit roll (1d20 + ability mod + weapon bonus + Tweaks/BBA — see `computeAttack`). */
  hit: RollSpec;
  /** Button text — always-signed mono, e.g. "+2" / "+0". */
  hitDisplay: string;
  /** Full hit formula with named mods for the popover, e.g. "1d20 + 1 (dex)". */
  hitTip: string;
  /** Damage roll (weapon die + melee str mod + weapon bonus unless opted out). */
  dmg: RollSpec;
  /** Button text — always-signed mono, e.g. "1d6+0" / "1d10+2". */
  dmgDisplay: string;
  /** The damage dice alone, e.g. "1d6". */
  dmgDie: string;
  /** The damage modifier alone, always signed, e.g. "+0". */
  dmgModDisplay: string;
  /** Full damage formula with named mods for the popover, e.g. "1d6 + 1 (str)". */
  dmgTip: string;
}

/** One equipped weapon. A weapon that is both melee+missile carries both modes
 *  (melee first); the row lets the player toggle which one is active. */
export interface AttackVM {
  id: string;
  itemId: string;
  synthetic?: boolean;
  name: string;
  img: string;
  /** One per attack mode, melee before missile. length 1 = a single static tag. */
  modes: AttackMode[];
  qualities: { label: string; icon: string }[];
  ammo?: AmmoSupplyVM;
}

export interface AmmoSupplyVM {
  count: number;
  label: string;
}

export interface SaveVM {
  key: OSESave;
  label: string;
  icon: string;
  target: number;
  breakdown?: string;
}

export interface ExplorationVM {
  key: string;
  label: string;
  icon: string;
  inSix: number;
}

export interface TopbarVM {
  level: number;
  nextLevel: number | null;
  /** `floor` is the class table's XP for the current level, `next` the actor's
   *  next-level XP — the two ends of the band the bar fills. */
  xp: { value: number; floor: number; next: number | null };
  /** Progress through the current level's XP band, 0–100. */
  pct: number;
  levelUps: { label: string; classItem: OseClassItem }[];
  classTracks: XpTrackVM[];
}

export interface XpTrackVM {
  name: string;
  level: number;
  nextLevel: number | null;
  xp: { value: number; floor: number; next: number | null };
  pct: number;
}

export interface WealthMovementVM {
  coins: { name: string; img: string; qty: number }[];
  move: { encounter: number; explore: number; travel: number };
}

export type InventorySortKey = "manual" | "category" | "name" | "weight";
export type SortDir = "asc" | "desc";

export interface InventoryItemVM {
  id: string;
  name: string;
  img: string;
  category: string; // "Weapon" | "Armour" | "Gear" | "Container"
  categoryRank: number; // weapon 0, armour 1, gear 2, container 3
  /** Weapon damage die, e.g. "1d8". "" for non-weapons. */
  damage: string;
  /** Item tags from system.tags (label + icon), deduped. [] if none. */
  tags: { label: string; icon: string }[];
  /** Short monogram for the grid card when the item has no real art. */
  monogram: string;
  weight: number;
  contentsWeight?: number;
  /** Carried item slots under Item-Based Encumbrance — the stored GM value, folded
   *  with quantity for item/container types only (weapon/armor count once). 0 when unset. */
  slots: number;
  /** Item cost in gp (system.cost). 0 when unset. */
  cost: number;
  /** Armour class for armour items — label is "AC"/"AAC" per the ascendingAC setting. null otherwise. */
  armorClass: { label: string; value: number } | null;
  sort: number; // manual order — osc-sheet `order` flag (falls back to item.sort)
  equippedSort: number; // manual order within the equipped tray — `equippedOrder` flag (falls back to `sort`)
  /** null when the item type can't be equipped (no `equipped` field). */
  equipped: boolean | null;
  /** null unless the item is a stack (qty > 1) or charged (max set). */
  quantity: { value: number; max: number } | null;
  /** `system.treasure` — coins, gems and other valuables; shown in the Treasure section. */
  treasure: boolean;
  /** The narrower subset the system buckets at 100 to a slot (`system.isCoinsOrGems`), so
   *  it carries no per-row slot figure. Other valuables count their slots normally. */
  coinsOrGems: boolean;
  isRation: boolean;
  isContainer: boolean;
  children: InventoryItemVM[]; // [] unless container; nested by containerId
}

/** @deprecated use InventoryVM.items (flat list with containers carrying children) */
export interface InventoryGroup {
  key: string;
  label: string;
  items: InventoryItemVM[];
}

export interface InventoryVM {
  items: InventoryItemVM[]; // top-level only; containers carry their children. Includes equipped items.
  /** Currently-equipped items, shown in the equipped tray (a subset of `items`). */
  equipped: InventoryItemVM[];
  count: number;
  /** @deprecated kept for grid view compatibility */
  groups: InventoryGroup[];
}

/** One spell level's panel: capacity, the prepared rows, and the full spellbook. */
export interface SpellLevelVM {
  level: number;
  /** used = casts still ready (sum of `cast`, drops as you cast); max = slot capacity. */
  slots: { used: number; max: number };
  /** Class+level rulebook slot maximum; null for custom classes and non-casters. */
  defaultMax: number | null;
  /** Filled slots = sum of `memorized` (persists across casts); caps memorisation. */
  occupied: number;
  /** Selected spells (`memorized > 0`), shown as prepared rows (incl. fully spent). */
  prepared: OseSpell[];
  /** Every known spell at this level (for the expandable spellbook). */
  spellbook: OseSpell[];
  /** Free-casting mode (memorization disabled): cast any known spell while points remain. */
  freeCasting: boolean;
  /** Free-casting point budget for the level: used = points spent, max = slot capacity. */
  points: { used: number; max: number };
}

export interface CoinVM {
  /** Uppercase denomination label, e.g. "GP". */
  denom: string;
  /** The backing treasure item's id (for quantity updates). */
  id: string;
  /** The backing item's actual name (e.g. "Gold Pieces", "[01.00] Gold (gp)"). */
  name: string;
  /** The backing item's image (Foundry item img); "" when unset. */
  img: string;
  value: number;
  /** gp value of one coin of this denom (system.cost, std fallback) — for the wealth total. */
  gpEach: number;
  /** System-derived: bucketed at 100 to a slot. Our coin naming is broader than the
   *  system's, so a coin row is not automatically one of these. */
  coinsOrGems: boolean;
  /** Per-unit item slots, for the rows that aren't bucketed — the count has to follow
   *  the live (draft) qty, so it can't be pre-multiplied. */
  itemslots: number;
}

/** A non-coin treasure item (gem, jewellery, …) surfaced in the Treasure section.
 *  Identified by `system.treasure === true`; kept out of the main inventory list. */
export interface TreasureVM {
  id: string;
  name: string;
  img: string;
  /** 2-letter fallback monogram when the item has no art. */
  monogram: string;
  /** Stack count; singletons (nulled `quantity`) fall back to 1. */
  qty: number;
  /** Carried weight in cn (cumulative — qty already folded in). */
  weight: number;
  /** gp value of one unit (system.cost). */
  cost: number;
  /** Summed gp value: qty × cost. */
  value: number;
  /** System-derived: bucketed at 100 to a slot (a gem), rather than counted per row. */
  coinsOrGems: boolean;
  /** Carried item slots — 0 when bucketed. */
  slots: number;
}

/** Fields shared by every row of the unified Treasure table (coins + valuables). */
interface WealthRowShared {
  /** Backing Foundry item id. */
  id: string;
  name: string;
  img: string;
  /** 2-letter fallback shown when the item has no art. */
  monogram: string;
  /** Coin count (editable) or treasure stack count (read-only). */
  qty: number;
  /** Carried weight in cn. */
  weight: number;
  /** Row gp value. */
  value: number;
  /** `system.isCoinsOrGems` — the rows the system buckets at 100 to a slot. The rest
   *  (a gold idol, a silver crown) take ordinary item slots, per row. */
  coinsOrGems: boolean;
}

/** An editable coin denomination row. */
export interface CoinWealthRow extends WealthRowShared {
  kind: "coin";
  /** Uppercase denomination label, e.g. "GP" (also the manual-order/draft key). */
  denom: string;
  /** gp value of one coin — the row value recomputes live as the qty is edited. */
  gpEach: number;
  /** Per-unit item slots. Kept per-unit (not folded with qty) because an un-bucketed
   *  coin row's slot count has to follow the qty being typed. */
  itemslots: number;
}

/** A read-only non-coin treasure row (gem, jewellery, …). */
export interface TreasureWealthRow extends WealthRowShared {
  kind: "treasure";
  /** Carried item slots (qty already folded in); 0 when the row is bucketed. */
  slots: number;
}

/** A single row of the Treasure table: coins and valuables in one list, rendered
 *  by one row component that branches on `kind` only for the interactive bits. */
export type WealthRow = CoinWealthRow | TreasureWealthRow;

/** Sortable columns of the unified Treasure table. `manual` = selectWealth's
 *  order (coins pp→cp, then valuables); the rest sort ALL rows together. */
export type WealthSortKey = "manual" | "item" | "qty" | "weight" | "value";

/** 0 unencumbered · 1/2/3 OSE movement breakpoints · 4 overloaded (over max). */
export type EncumbranceTier = 0 | 1 | 2 | 3 | 4;

export interface EncumbranceVM {
  enabled: boolean;
  /** Active scheme from the system setting ("basic" | "detailed" | "complete" | "itembased");
   *  "" when the actor exposes no encumbrance. Drives the load unit shown across the tab. */
  variant: string;
  value: number;
  max: number;
  /** Fraction 0–1 for the progress bar. */
  pct: number;
  /** Colour tier — the band the fill (`pct`) sits in among `bands`. Drives the bar's
   *  colour and the movement-score tint alike; never armor-driven. */
  tier: EncumbranceTier;
  /** e.g. "Unencumbered" — derived from `tier`. */
  status: string;
  /** Variant-aware value/max readout, e.g. "1071 / 1600 cn" or "10 / 16 items". */
  label: string;
  /** Item-based only: the equipped track's cap, so the Equipped section can show "5 / 9". */
  equippedMax?: number;
  /** Basic mode only: equipped armor weight class, surfaced as its own popover row
   *  (it slows movement but does not tint the bar). Undefined for other variants. */
  armorTier?: "unarmored" | "light" | "heavy";
  /** The three movement rates at the current tier (same source as the header MOVE pop). */
  moveBands: MoveBands;
  /** Tier boundaries as % of the bar, from the system's own variant-aware `steps`
   *  (empty when the bar paints a single solid colour — see selectEncumbrance). */
  bands: number[];
  /** Solid bar colour when `bands` is empty (basic-immobile → red). Defaults to `tier`. */
  barTier?: EncumbranceTier;
}
