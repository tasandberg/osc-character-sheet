import { useEffect, useRef } from "react";
import { cx } from "@ui/cx";
import { ChoiceIcon } from "../ChoiceIcon";
import { MoreBelow } from "../MoreBelow";
import type { CreationClass, CreationRules } from "../rules";
import { ScoreLine } from "../scores/ScoreLine";
import { warmCompendiumDetail } from "../useCompendiumDetail";
import type { AbilityScores } from "../scores/scoresDraft";
import {
  formatModifiers,
  raceStanding,
  requirementText,
  type CreationRace,
} from "./raceDraft";
import { RaceDetails } from "./RaceDetails";
import { WIZARD_HEAD, WIZARD_HEAD_TITLE } from "@src/CreationWizard/headClasses";

type Props = {
  races: CreationRace[];
  classes: CreationClass[];
  scores: AbilityScores;
  chosen?: CreationRace;
  rules: Pick<
    CreationRules,
    "raceDetail" | "raceScores" | "liftRaceClassLimits"
  >;
  onChoose: (race: CreationRace) => void;
};

const classCount = (race: CreationRace) =>
  race.classLimits.length
    ? `${race.classLimits.length} ${race.classLimits.length === 1 ? "class" : "classes"}`
    : "Any class";

export function RaceStep({
  races,
  classes,
  scores,
  chosen,
  rules,
  onChoose,
}: Props) {
  const paneRef = useRef<HTMLDivElement>(null);
  const asideRef = useRef<HTMLElement>(null);
  const showClasses = !rules.liftRaceClassLimits;
  const racesKey = races.map((race) => race.uuid).join(" ");
  const { raceDetail } = rules;
  useEffect(() => {
    for (const uuid of racesKey.split(" ").filter(Boolean))
      warmCompendiumDetail(uuid, raceDetail);
  }, [racesKey, raceDetail]);
  return (
    <div className="osc-creation-split osc-creation-class-step">
      <div
        ref={paneRef}
        className="osc-creation-pane osc-creation-class-pane u-gap-3"
      >
        <div className="u-stack u-gap-1">
          <div className={WIZARD_HEAD}>
            <h2
              className={cx(WIZARD_HEAD_TITLE, !chosen && "u-text-brass")}
            >
              Choose a Race
            </h2>
          </div>
          <ScoreLine scores={scores} label="Your scores" />
        </div>
        <fieldset>
          <legend className="tw:sr-only">Race</legend>
          <table className="osc-creation-class-table">
            <thead>
              <tr>
                <th>
                  <span className="tw:sr-only">Choose</span>
                </th>
                <th>Race</th>
                <th>Requires</th>
                <th>Ability mods</th>
                {showClasses && <th>Classes</th>}
              </tr>
            </thead>
            <tbody>
              {races.map((race) => {
                const standing = raceStanding(race, scores);
                const eligible = standing.status === "open";
                const selected = chosen?.uuid === race.uuid;
                return (
                  <tr
                    key={race.uuid}
                    className={cx(selected && "osc-creation-class-selected")}
                    aria-disabled={!eligible || undefined}
                    onClick={eligible ? () => onChoose(race) : undefined}
                  >
                    <td className="osc-creation-class-select">
                      <label className="vm-check vm-check-radio">
                        <input
                          className="vm-check-input"
                          type="radio"
                          name="osc-creation-race"
                          aria-label={race.name}
                          checked={selected}
                          disabled={!eligible}
                          onChange={() => onChoose(race)}
                        />
                        <span className="vm-check-box">
                          <span className="vm-check-dot" />
                        </span>
                      </label>
                    </td>
                    <td className="osc-creation-class-name u-fs-md">
                      <span className="u-row">
                        <ChoiceIcon
                          name={race.name}
                          size={18}
                          color={!eligible ? "mute" : selected ? "gold" : "dim"}
                        />
                        {race.name}
                      </span>
                    </td>
                    <td className="vm-mono">
                      {eligible || showClasses ? (
                        requirementText(race) || "—"
                      ) : (
                        <span className="osc-creation-class-reason u-fs-xs">
                          Needs {standing.note}
                        </span>
                      )}
                    </td>
                    <td className="vm-mono">
                      {formatModifiers(race.modifiers)}
                    </td>
                    {showClasses && (
                      <td
                        className={eligible ? "vm-mono u-text-dim" : undefined}
                      >
                        {eligible ? (
                          classCount(race)
                        ) : (
                          <span className="osc-creation-class-reason u-fs-xs">
                            Needs {standing.note}
                          </span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </fieldset>
        <p className="vm-help">
          Race ability modifiers apply before class requirements. Languages come
          from the race.
        </p>
        <MoreBelow scroller={paneRef} contentKey={races} />
      </div>
      <aside
        ref={asideRef}
        className="osc-creation-aside osc-creation-class-aside u-stack"
        aria-label={chosen ? `${chosen.name} race` : "Race details"}
      >
        {chosen ? (
          <RaceDetails
            key={chosen.uuid}
            race={chosen}
            classes={classes}
            scores={scores}
            rules={rules}
          />
        ) : (
          <>
            <div className={WIZARD_HEAD}>
              <h2 className={WIZARD_HEAD_TITLE}>Race</h2>
            </div>
            <p className="vm-help">
              Choose a race to see its abilities, languages and classes.
            </p>
          </>
        )}
        <MoreBelow scroller={asideRef} contentKey={chosen?.uuid} />
      </aside>
    </div>
  );
}
