import { useState } from "react";
import type { ReactNode } from "react";
import {
  Modal,
  Button,
  SectionTitle,
  ConfirmDialog,
  OverrideValue,
  StampCell,
  NumberInput,
  ValidatedInput,
  Combobox,
  Check,
  Monogram,
  IconButton,
} from "@src/OscSheet/components/ui";
import { useOscSheetContext } from "@app/context";
import {
  selectClassDefaults,
  selectDerivation,
  selectProgression,
} from "@domain/classRules";
import { DerivedHint } from "./DerivedHint";
import { HoverTip } from "@ui/HoverTip";
import { usesAscendingAC } from "@domain/chat/targeting";
import type { OSESave } from "@domain/types";
import { hpUpdate } from "@domain/hp";
import { FLAGS, flagDeletePath, flagPath, readFlag } from "@domain/flags";
import { ExplorationSection } from "./ExplorationSection";
import {
  type EmployerOption,
  employerLoyaltyDefault,
  selectEmployerOptions,
  worldActors,
} from "./employer";
import {
  ED_FIELD,
  ED_HINT,
  LAB_ID,
  SPAN_4,
  SPAN_6,
  SPAN_COMBO,
  SPAN_FULL,
} from "./classes";

function employerFace({ name, img }: EmployerOption): ReactNode {
  return (
    <>
      <Monogram
        img={img}
        monogram={name.charAt(0).toUpperCase()}
        className="tw:size-5 tw:flex-none tw:grid tw:place-items-center tw:overflow-hidden tw:rounded-full tw:object-cover u-bg-2 u-text-dim u-fs-3xs"
      />
      <span className="combobox-optlabel">{name}</span>
    </>
  );
}

const fmtMod = (n: number) => (n >= 0 ? "+" : "") + n;
const clamp = (n: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, n));

const ALIGNMENTS = ["Lawful", "Neutral", "Chaotic"];
const SAVE_DEFS: { k: OSESave; n: string }[] = [
  { k: "death", n: "Death / Poison" },
  { k: "wand", n: "Magic Wands" },
  { k: "paralysis", n: "Paralysis / Petrify" },
  { k: "breath", n: "Breath Attacks" },
  { k: "spell", n: "Spells / Rods / Staves" },
];
type ConfirmState = {
  title: string;
  body: string;
  fn: () => void;
  confirmLabel?: string;
} | null;

function HeaderPortrait({ src }: { src?: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return null;
  return (
    <img
      className="ed-id-chip"
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      onError={() => setBroken(true)}
    />
  );
}

export function EditModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { actor, updateActor } = useOscSheetContext();
  const [confirm, setConfirm] = useState<ConfirmState>(null);
  const requestConfirm = (
    title: string,
    body: string,
    fn: () => void,
    confirmLabel?: string,
  ) => setConfirm({ title, body, fn, confirmLabel });

  if (!open) return null;

  const sys = actor.system;
  const stored = actor._source?.system;
  const defaults = selectClassDefaults(actor);
  const set = (key: string, value: string | number | boolean) =>
    void updateActor({ [key]: value });

  // --- Identity / progression ---
  const systemFlagsPath = `flags.${game.system.id}`;
  const classTitle = (sys.classes ?? [])
    .map((c) => c.system.title)
    .filter(Boolean)
    .join(" / ");
  const usingClassTitle = sys.details.title === classTitle;
  const commitTitle = (v: string) =>
    void updateActor(
      !v && sys.details.title
        ? {
            "system.details.title": "",
            [`${systemFlagsPath}.classTitles`]: false,
          }
        : { "system.details.title": v },
    );
  const resetTitle = () =>
    void updateActor({
      "system.details.title": "",
      [`${systemFlagsPath}.-=classTitles`]: null,
    });
  const isRetainer = sys.retainer?.enabled === true;
  const loyalty = sys.retainer?.loyalty ?? 0;
  const allActors = isRetainer ? worldActors() : [];
  const employerOptions = selectEmployerOptions(allActors, actor.id);
  const storedEmployerId = readFlag<string>(actor, FLAGS.employer) ?? "";
  const employerId = employerOptions.some((o) => o.id === storedEmployerId)
    ? storedEmployerId
    : "";
  const loyaltyDefault = employerLoyaltyDefault(
    allActors.find((a) => a.id === employerId),
  );
  const setEmployer = (id: string) =>
    void updateActor(
      id
        ? { [flagPath(FLAGS.employer)]: id }
        : { [flagDeletePath(FLAGS.employer)]: null },
    );
  const { derived } = selectProgression(actor);
  const breakdown = selectDerivation(actor);
  const dexInit = sys.scores.dex.init;
  const initMod = sys.initiative?.mod ?? 0;
  const storedInitMod = actor._source?.system?.initiative?.mod ?? initMod;
  const effectInit = initMod - storedInitMod;
  const initBase = dexInit + effectInit;
  const initEff = initBase + storedInitMod;
  const initBaseText =
    `DEX ${fmtMod(dexInit)}` +
    (effectInit ? `, effects ${fmtMod(effectInit)}` : "");

  // --- Attack (THAC0 descending / Attack Bonus ascending) ---
  const ascendingAC = usesAscendingAC();
  const atkLabel = ascendingAC ? "Attack Bonus" : "THAC0";
  const atkKey = ascendingAC ? "system.thac0.bba" : "system.thac0.value";
  const atkShown = ascendingAC ? sys.thac0.bba : sys.thac0.value;
  const atkStored = ascendingAC ? stored?.thac0?.bba : stored?.thac0?.value;
  const atkVal = derived ? atkShown : (atkStored ?? atkShown);
  const atkDefault =
    derived || defaults.thac0 == null
      ? null
      : ascendingAC
        ? 19 - defaults.thac0
        : defaults.thac0;
  const atkOverridden = atkDefault != null && atkVal !== atkDefault;

  // --- Movement ---
  // Mirror OSE's own sheet: show system.movement.base (the derived getter —
  // encumbrance-scaled when auto, raw when manual), disabled while auto-calculate is
  // on. The checkbox only toggles the flag. Floored so a breakpoint fraction doesn't
  // render as e.g. 82.5; editing (auto off) writes the raw base.
  const movementAuto = sys.config?.movementAuto ?? true;
  const rawMoveBase = actor._source?.system?.movement?.base ?? 120;
  const moveShown = movementAuto
    ? Math.floor(sys.movement?.base ?? rawMoveBase)
    : rawMoveBase;

  const footer = (
    <Button variant="primary" onClick={onClose}>
      Close
    </Button>
  );

  return (
    <Modal
      open={open}
      title={<span>✎ Edit Character</span>}
      onClose={onClose}
      footer={footer}
      className="modal-inset fe-modal"
    >
      <div className="fe-modal-body tw:flex tw:flex-col tw:gap-5">
        {/* Identity */}
        <div className="ed-sec tw:flex tw:flex-col tw:gap-3">
          <SectionTitle>
            <HeaderPortrait key={actor.img} src={actor.img} />
            Identity &amp; Vitals:{" "}
            <em className="ed-id-class tw:font-sans tw:not-italic tw:text-(length:--fs-xs) tw:text-text-dim">
              {sys.details.class.replace(/-/g, " ")}
            </em>
          </SectionTitle>
          <div className="ed-id-grid tw:flex-auto tw:min-w-0 tw:grid tw:grid-cols-12 tw:gap-[14px] tw:content-start">
            <label className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Name</span>
              <ValidatedInput
                className="input"
                value={actor.name}
                validate={(v) => (v ? null : "name can’t be empty")}
                onCommit={(v) => set("name", v)}
              />
            </label>
            <div className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Title</span>
              {classTitle && !usingClassTitle && (
                <span className="u-inline-flex tw:absolute tw:top-0 tw:right-0">
                  <IconButton
                    variant="accent"
                    size="sm"
                    aria-label={`Use class title “${classTitle}”`}
                    onClick={() =>
                      requestConfirm(
                        "Use class title?",
                        `Replace the title with the class title “${classTitle}”.`,
                        resetTitle,
                        "Use class title",
                      )
                    }
                  >
                    <i
                      className="fas fa-wand-magic-sparkles"
                      aria-hidden="true"
                    />
                  </IconButton>
                  <HoverTip align="center">
                    Use class title “{classTitle}”
                  </HoverTip>
                </span>
              )}
              <ValidatedInput
                className="input"
                aria-label="Title"
                value={sys.details.title}
                validate={() => null}
                onCommit={commitTitle}
              />
            </div>
            <label className={`${ED_FIELD} ${SPAN_COMBO}`}>
              <span className={LAB_ID}>Alignment</span>
              <Combobox
                value={sys.details.alignment}
                options={ALIGNMENTS.map((a) => ({ value: a, label: a }))}
                onCommit={(v) => set("system.details.alignment", v)}
                createHint="Type to set a custom alignment"
                newOptionLabel={(q) => `Custom: “${q}”`}
              />
            </label>

            <label className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Current HP</span>
              <NumberInput
                className="input mono"
                value={sys.hp.value}
                min={0}
                max={sys.hp.max}
                onCommit={(n) =>
                  void updateActor(hpUpdate(actor, n, sys.hp.max))
                }
              />
            </label>
            <label className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Max HP</span>
              <NumberInput
                className="input mono"
                value={stored?.hp?.max ?? sys.hp.max}
                min={1}
                onCommit={(n) => set("system.hp.max", n)}
              />
            </label>

            <div className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Initiative Mod</span>
              <NumberInput
                className="input mono"
                value={initEff}
                onCommit={(n) => set("system.initiative.mod", n - initBase)}
              />
              <OverrideValue
                overridden={storedInitMod !== 0}
                defaultText={initBaseText}
                onResetRequest={() =>
                  requestConfirm(
                    "Reset Initiative?",
                    `Revert to the rule default of ${initBaseText}.`,
                    () => set("system.initiative.mod", 0),
                  )
                }
              />
            </div>

            <div className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>{atkLabel}</span>
              <NumberInput
                className="input mono"
                value={atkVal}
                disabled={derived}
                onCommit={(n) => set(atkKey, n)}
              />
              {derived && (
                <DerivedHint
                  className="hint"
                  breakdown={breakdown[ascendingAC ? "bba" : "thac0"]}
                />
              )}
              {atkDefault != null && (
                <OverrideValue
                  overridden={atkOverridden}
                  defaultText={`default · ${atkDefault}`}
                  onResetRequest={() =>
                    requestConfirm(
                      `Reset ${atkLabel}?`,
                      `Revert to the class default of ${atkDefault}.`,
                      () => set(atkKey, atkDefault),
                    )
                  }
                />
              )}
            </div>

            <div className={`${ED_FIELD} ${SPAN_4}`}>
              <span className={LAB_ID}>Base Movement</span>
              <NumberInput
                className="input mono"
                value={moveShown}
                min={0}
                disabled={movementAuto}
                onCommit={(n) => set("system.movement.base", n)}
              />
              <Check
                className="ed-movecalc"
                checked={movementAuto}
                onChange={(e) =>
                  set("system.config.movementAuto", e.target.checked)
                }
              >
                Auto-calculate movement
              </Check>
            </div>

            <Check
              className={`ed-retainer ${SPAN_FULL} tw:border-t tw:border-t-border-soft tw:pt-3`}
              checked={isRetainer}
              onChange={(e) => set("system.retainer.enabled", e.target.checked)}
            >
              Retainer
            </Check>
            {isRetainer && (
              <>
                <label className={`${ED_FIELD} ${SPAN_6} fade-in`}>
                  <span className={LAB_ID}>Wage</span>
                  <ValidatedInput
                    className="input"
                    value={sys.retainer?.wage ?? ""}
                    validate={() => null}
                    onCommit={(v) => set("system.retainer.wage", v)}
                  />
                </label>
                <label className={`${ED_FIELD} ${SPAN_6} fade-in`}>
                  <span className={LAB_ID}>Loyalty Rating</span>
                  <NumberInput
                    className="input mono"
                    value={loyalty}
                    min={0}
                    max={12}
                    onCommit={(n) =>
                      set("system.retainer.loyalty", clamp(n, 0, 12))
                    }
                  />
                  {loyaltyDefault && (
                    <OverrideValue
                      overridden={loyalty !== loyaltyDefault.loyalty}
                      defaultText={`Value based on employer’s CHA: ${loyaltyDefault.loyalty}`}
                      onResetRequest={() =>
                        requestConfirm(
                          "Reset Loyalty Rating?",
                          `Revert to the default of ${loyaltyDefault.loyalty} from ${loyaltyDefault.employerName}’s CHA ${loyaltyDefault.cha}.`,
                          () =>
                            set(
                              "system.retainer.loyalty",
                              loyaltyDefault.loyalty,
                            ),
                        )
                      }
                    />
                  )}
                </label>
                <label
                  className={`${ED_FIELD} ${SPAN_6} tw:@max-[560px]/fwin:col-span-12 fade-in`}
                >
                  <span className={LAB_ID}>
                    Employer{" "}
                    <span
                      className={`${ED_HINT} tw:normal-case tw:tracking-normal`}
                    >
                      optional
                    </span>
                  </span>
                  <Combobox
                    value={employerId}
                    options={[
                      { value: "", label: "None" },
                      ...employerOptions.map((o) => ({
                        value: o.id,
                        label: o.name,
                        node: employerFace(o),
                      })),
                    ]}
                    onCommit={setEmployer}
                    renderValue={(id) => {
                      const o = employerOptions.find((e) => e.id === id);
                      return o ? employerFace(o) : null;
                    }}
                    allowCreate={false}
                  />
                </label>
              </>
            )}
          </div>
        </div>

        {/* Saving Throws */}
        <div className="ed-sec tw:flex tw:flex-col tw:gap-3">
          <SectionTitle
            hint={derived ? "roll ≥ target" : "roll ≥ target · default shown"}
          >
            Saving Throws
          </SectionTitle>
          <div className="ed-cells ed-save tw:grid tw:gap-2 tw:grid-cols-5">
            {SAVE_DEFS.map(({ k, n }) => {
              const def = derived ? null : (defaults.saves?.[k] ?? null);
              const value = derived
                ? sys.saves[k].value
                : (stored?.saves?.[k]?.value ?? sys.saves[k].value);
              const overridden = def != null && value !== def;
              return (
                <StampCell
                  key={k}
                  stampKey={k.slice(0, 1).toUpperCase()}
                  fullName={n}
                  value={value}
                  onChange={(v) => set(`system.saves.${k}.value`, v)}
                  min={1}
                  max={20}
                  disabled={derived}
                  caption={
                    derived ? (
                      <DerivedHint breakdown={breakdown[`saves.${k}`]} />
                    ) : def != null ? (
                      `default ${def}`
                    ) : (
                      ""
                    )
                  }
                  overridden={overridden}
                  onResetRequest={
                    def != null
                      ? () =>
                          requestConfirm(
                            `Reset ${n}?`,
                            `Revert to the rule default of ${def}.`,
                            () => set(`system.saves.${k}.value`, def),
                          )
                      : undefined
                  }
                />
              );
            })}
          </div>
        </div>

        <ExplorationSection />
      </div>

      <ConfirmDialog
        open={confirm != null}
        title={confirm?.title ?? ""}
        body={confirm?.body ?? ""}
        confirmLabel={confirm?.confirmLabel ?? "Reset"}
        variant="primary"
        onConfirm={() => {
          confirm?.fn();
          setConfirm(null);
        }}
        onCancel={() => setConfirm(null)}
      />
    </Modal>
  );
}
