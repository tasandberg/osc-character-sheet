import type { ReactNode } from "react";
import { Modal, VerticalTabs } from "@ui";
import {
  VellumCheckbox,
  VellumField,
  VellumSegmented,
} from "@features/settings/controls";
import { THEME_OPTIONS } from "@src/OscSheet/theme";
import { setSetting, useOscSettings } from "@src/OscSheet/settings";
import type { RaceMode } from "./race/raceDraft";
import { RollMethodsSettings } from "./scores/RollMethods";

const RACE_MODES: { value: RaceMode; label: string }[] = [
  { value: "separate", label: "Separate race and class" },
  { value: "asClass", label: "Race as class" },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="u-stack u-gap-4">
      <h4 className="vm-section-title u-m-0">{title}</h4>
      {children}
    </div>
  );
}

function AppearanceSection() {
  const { theme } = useOscSettings();
  return (
    <Section title="Appearance">
      <VellumField label="Theme" helper="Shared with your character sheets.">
        <VellumSegmented
          label="Theme"
          options={THEME_OPTIONS}
          value={theme}
          onChange={(next) => setSetting("theme", next)}
        />
      </VellumField>
    </Section>
  );
}

function HitPointsSection() {
  const settings = useOscSettings();
  return (
    <Section title="Hit points">
      <VellumCheckbox
        label="Maximum hit points at 1st level"
        checked={settings.maxHitPointsAtFirstLevel}
        onChange={(checked) => setSetting("maxHitPointsAtFirstLevel", checked)}
      />
    </Section>
  );
}

function RaceAndClassSection() {
  const settings = useOscSettings();
  const raceAsClass = settings.raceMode === "asClass";
  return (
    <Section title="Race and class">
      <div className="u-stack u-gap-2">
        <VellumSegmented
          label="Race and class"
          options={RACE_MODES}
          value={settings.raceMode}
          onChange={(next) => setSetting("raceMode", next)}
        />
        <div className="vm-field-helper u-text-muted">
          Only matters when the world has race items.
        </div>
      </div>
      <div className="vm-field">
        <div className="u-stack u-gap-1">
          <span className="vm-key">Race limits</span>
          <div className="vm-field-helper u-text-muted">
            {raceAsClass
              ? "Switch to separate race and class to lift race limits."
              : "Optional rule."}
          </div>
        </div>
        <div className="u-stack u-gap-2">
          <VellumCheckbox
            label="Any class for any race"
            checked={settings.liftRaceClassLimits}
            disabled={raceAsClass}
            onChange={(checked) => setSetting("liftRaceClassLimits", checked)}
          />
          <VellumCheckbox
            label="No race level limits"
            checked={settings.liftRaceLevelLimits}
            disabled={raceAsClass}
            onChange={(checked) => setSetting("liftRaceLevelLimits", checked)}
          />
        </div>
      </div>
    </Section>
  );
}

export function WizardSettings({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <Modal
      open={open}
      title={<span className="vm-heading">Wizard settings</span>}
      onClose={onClose}
      className="modal-inset osc-settings-modal osc-wizard-settings-modal"
    >
      <VerticalTabs
        label="Wizard settings"
        tabs={[
          {
            id: "scores",
            label: "Ability scores",
            content: (
              <Section title="Ability scores">
                <RollMethodsSettings />
              </Section>
            ),
          },
          {
            id: "hitPoints",
            label: "Hit points",
            content: <HitPointsSection />,
          },
          {
            id: "raceAndClass",
            label: "Race and class",
            content: <RaceAndClassSection />,
          },
          {
            id: "appearance",
            label: "Appearance",
            content: <AppearanceSection />,
          },
        ]}
      />
    </Modal>
  );
}
