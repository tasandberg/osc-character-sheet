import type { ReactNode } from "react";
import { cx } from "./cx";

export function LeaderRow({
  label,
  children,
  valueClassName,
  compact,
}: {
  label: ReactNode;
  children: ReactNode;
  valueClassName?: string;
  compact?: boolean;
}) {
  return (
    <div className="vm-leader-row">
      {label}
      <span className="leader-row-fill" aria-hidden="true" />
      <span
        className={cx(
          "vm-leader-row-value",
          compact && "u-fs-sm",
          valueClassName,
        )}
      >
        {children}
      </span>
    </div>
  );
}
