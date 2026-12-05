import type { TabItem } from "@layout/types";

type Props = { tabs: TabItem[]; active: string; onSelect: (id: string) => void };

/** Horizontal tab bar; shown only at lg (app ≥ 740c), where it replaces the rail. */
export function TabBar({ tabs, active, onSelect }: Props) {
  return (
    <div
      data-testid="tab-bar"
      className="vm-htabs tw:hidden tw:@lg/app:mb-4 tw:@lg/app:flex"
      role="tablist"
    >
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          data-testid={`tab-${t.id.replace(/^page-/, "")}`}
          aria-selected={t.id === active}
          aria-controls="osc-tabpanel"
          className="vm-htab"
          onClick={() => onSelect(t.id)}
        >
          {t.icon && <span className="vm-htab-icon">{t.icon}</span>}
          {t.label}
          {t.count != null && <span className="vm-htab-count">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
