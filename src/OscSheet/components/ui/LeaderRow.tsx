import type { ReactNode } from "react";
import { cx } from "./cx";

export function LeaderRow({
  label,
  children,
  valueClassName,
}: {
  label: ReactNode;
  children: ReactNode;
  valueClassName?: string;
}) {
  return (
    <div className="vm-leader-row">
      {label}
      <span className="leader-row-fill" aria-hidden="true" />
      <span className={cx("vm-leader-row-value", valueClassName)}>{children}</span>
    </div>
  );
}
