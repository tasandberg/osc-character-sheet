import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";

type VerticalTab = {
  id: string;
  label: string;
  content: ReactNode;
};
type Props = {
  label: string;
  tabs: VerticalTab[];
  className?: string;
};

const STEPS: Record<string, (index: number, count: number) => number> = {
  ArrowDown: (index, count) => (index + 1) % count,
  ArrowUp: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_, count) => count - 1,
};

/** @category Navigation */
export function VerticalTabs({ label, tabs, className }: Props) {
  const [selectedId, setSelectedId] = useState(tabs[0].id);
  const listRef = useRef<HTMLDivElement>(null);
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const selected = tabs.find((tab) => tab.id === selectedId) ?? tabs[0];

  const onKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const target = step(index, tabs.length);
    setSelectedId(tabs[target].id);
    listRef.current?.querySelectorAll<HTMLElement>("[role=tab]")[target]?.focus();
  };

  return (
    <div className={cx("u-flex u-flex-1 tw:min-h-0", className)}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        aria-orientation="vertical"
        className="u-stack u-gap-1 u-items-start u-p-4 u-flex-none tw:overflow-y-auto tw:border-r tw:border-border"
      >
        {tabs.map((tab, index) => {
          const isSelected = tab === selected;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={tabId(tab.id)}
              aria-selected={isSelected}
              aria-controls={isSelected ? panelId : undefined}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedId(tab.id)}
              onKeyDown={(event) => onKeyDown(index, event)}
              className="vm-tab tw:border-b-0! tw:font-sans tw:font-semibold tw:whitespace-nowrap"
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={tabId(selected.id)}
        className="u-flex-1 u-p-4 tw:overflow-y-auto"
      >
        {selected.content}
      </div>
    </div>
  );
}
