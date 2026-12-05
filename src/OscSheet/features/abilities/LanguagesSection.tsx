import { useMemo, useState } from "react";
import { useOscSheetContext } from "@app/context";
import { SectionHeader } from "@ui/SectionHeader";
import { IconButton } from "@ui/IconButton";
import { Tag } from "@ui/Tag";
import { Combobox } from "@ui/Combobox";
import { cx } from "@ui/cx";
import { FLAVOUR } from "@features/abilities/classes";

/** INT literacy/spoken mods resolve to localized labels on the actor; compose a flavour line. */
function useFlavour(): string | null {
  const { actor } = useOscSheetContext();
  const int = actor.system.scores?.int as
    | { literacy?: string; spoken?: string }
    | undefined;
  const literacy = int?.literacy ? game.i18n.localize(int.literacy) : "";
  const spoken = int?.spoken ? game.i18n.localize(int.spoken) : "";
  const parts = [literacy, spoken].filter(Boolean);
  return parts.length ? parts.join(". ") + "." : null;
}

/**
 * Languages as ink-stamp chips with an inline edit mode (local toggle; also
 * driven by the optional `editing` prop so a host edit mode can force it on).
 * Edit mode: remove via the chip ×, add from CONFIG.OSE choices not already
 * present, or type a custom language. Persists to `system.languages.value`.
 */
export function LanguagesSection({ editing: forced }: { editing?: boolean }) {
  const { actor, updateActor, canEdit } = useOscSheetContext();
  const [localEditing, setLocalEditing] = useState(false);
  // Read-only sheets can never enter edit mode (chips stay static, no add/remove).
  const editing = canEdit && (forced || localEditing);

  const current = actor.system.languages.value;
  const flavour = useFlavour();

  const choices = useMemo(() => {
    const all = CONFIG.OSE?.languages ?? [];
    return all.filter((l) => !current.includes(l));
  }, [current]);

  const persist = (next: string[]) =>
    updateActor({ "system.languages.value": next });

  const add = (lang: string) => {
    const value = lang.trim();
    if (!value || current.includes(value)) return;
    persist([...current, value]);
  };

  const remove = (lang: string) =>
    persist(current.filter((l) => l !== lang));

  return (
    <section className="osc-section">
      <SectionHeader
        title="Languages"
        controls={
          !forced && canEdit && (
            <IconButton
              variant="accent"
              on={editing}
              title={editing ? "Done editing languages" : "Edit languages"}
              aria-label={editing ? "Done editing languages" : "Edit languages"}
              aria-pressed={editing}
              onClick={() => setLocalEditing((e) => !e)}
            >
              <i
                className={cx("fas", editing ? "fa-check" : "fa-pen")}
                aria-hidden="true"
              />
            </IconButton>
          )
        }
      />

      <div
        className="tw:flex tw:flex-wrap tw:items-center tw:gap-1"
        data-testid="languages"
      >
        {current.length === 0 && !editing && (
          <span className="tw:text-(length:--fs-xs) tw:text-text-dim">
            None
          </span>
        )}
        {current.map((lang) => (
          <Tag
            key={lang}
            onRemove={editing ? () => remove(lang) : undefined}
            removeLabel={`Remove ${lang}`}
          >
            {lang}
          </Tag>
        ))}
      </div>

      {editing && (
        <label className="tw:mt-3 tw:block tw:max-w-[220px]">
          <span className="tw:sr-only">Add a language</span>
          <Combobox
            value=""
            options={choices.map((l) => ({ value: l, label: l }))}
            onCommit={add}
            placeholder="Add a language…"
            createHint="Type to add a custom language"
            newOptionLabel={(q) => `Add “${q}”`}
          />
        </label>
      )}

      {flavour && <p className={FLAVOUR}>{flavour}</p>}
    </section>
  );
}
