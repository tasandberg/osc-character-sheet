import { cx } from "./cx";
import type { HTMLAttributes, ReactNode } from "react";

type Props = HTMLAttributes<HTMLHeadingElement> & {
  hint?: ReactNode;
  /**
   * `sub` — small uppercase sans label for sub-section heads (e.g. inventory
   * "Equipped" / "All Items"). `bare` — keeps the display type but drops the
   * rule + margins, for embedded heads like a modal title.
   */
  variant?: "sub" | "bare" | "hairline";
};

const VARIANT_CLASS = {
  sub: "vm-sheet-head-sub",
  bare: "vm-sheet-head-bare",
  hairline: "osc-sheet-head-hairline",
} as const;

/** @category Layout */
export function SectionTitle({ hint, variant, children, className, ...rest }: Props) {
  return (
    <h3
      className={cx(
        "vm-sheet-head",
        variant === "sub" ? VARIANT_CLASS.sub : "tw:leading-[inherit]",
        variant && variant !== "sub" && VARIANT_CLASS[variant],
        className,
      )}
      {...rest}
    >
      {children}
      {hint != null && <span className="vm-sheet-head-hint">{hint}</span>}
    </h3>
  );
}
