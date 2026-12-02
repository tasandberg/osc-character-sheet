import "./wizard.scss";
import "./vellum-candidates.scss";
import { useEffect, useMemo, useState } from "react";
import { useOscSettings } from "@src/OscSheet/settings";
import { foundryCreationRules, settingRules } from "./foundryRules";
import { houseRules, readHouseRuleSettings } from "./houseRuleSettings";
import { CreationWizard } from "./CreationWizard";
import type { CreationRules } from "./rules";
import type { OSEActor } from "@domain/types";
import { SheetErrorBoundary } from "@app/ErrorBoundary";

type Props = {
  actor?: OSEActor;
  onTitle?: (title: string) => void;
  onCreated?: () => void;
};

export default function CreationWizardApp(props: Props) {
  return (
    <SheetErrorBoundary variant="wizard">
      <CreationWizardRoot {...props} />
    </SheetErrorBoundary>
  );
}

function CreationWizardRoot({ actor, onTitle, onCreated }: Props) {
  const [loadedRules, setCreationRules] = useState<CreationRules>();
  const settings = useOscSettings();
  const creationRules = useMemo(
    () => loadedRules && { ...loadedRules, ...settingRules(settings) },
    [loadedRules, settings],
  );
  const rules = useMemo(
    () =>
      houseRules({
        ...readHouseRuleSettings(),
        maxHitPointsAtFirstLevel: creationRules?.maxHitPointsAtFirstLevel,
        raceMode: creationRules?.races.length
          ? creationRules.raceMode
          : undefined,
        ...(creationRules?.races.length && creationRules.raceMode === "separate"
          ? {
              liftRaceClassLimits: creationRules.liftRaceClassLimits,
              liftRaceLevelLimits: creationRules.liftRaceLevelLimits,
            }
          : {}),
      }),
    [creationRules],
  );
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void foundryCreationRules(actor).then(
      (loaded) => {
        if (!live) return;
        setCreationRules(loaded);
        setFailed(false);
      },
      (error) => {
        console.error(error);
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [actor, attempt]);
  if (failed)
    return (
      <div className="osc-sheet-app osc-creation-wizard-app vm-paper">
        <div role="alert" className="u-stack u-gap-3 u-items-start u-p-5">
          <p className="vm-help">
            Couldn’t load the classes and races for character creation.
          </p>
          <button
            type="button"
            className="vm-btn vm-btn-secondary"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      </div>
    );
  if (!creationRules) return null;
  return (
    <CreationWizard
      worldName={game.world?.title ?? ""}
      houseRules={rules}
      rules={creationRules}
      onTitle={onTitle}
      onCreated={onCreated}
    />
  );
}
