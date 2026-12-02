import {
  createContext,
  useContext,
  type DragEventHandler,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { IconButton } from "@ui/IconButton";
import { Monogram } from "@ui/Monogram";

export const DISCLOSURE_INDENT =
  "tw:pl-[calc(var(--spacer-5)+var(--spacer-2))]";

type Disclosure = { label: string; expanded: boolean; onToggle: () => void };

const DisclosureContext = createContext<Disclosure | null>(null);

export function RowIcon({
  img,
  name,
  large,
}: {
  img?: string | null;
  name: string;
  large?: boolean;
}) {
  const disclosure = useContext(DisclosureContext);
  const size = large ? "tw:size-6" : "tw:size-5";
  const monogram = (name.trim().charAt(0) || "?").toUpperCase();
  const box = `tw:grid ${size} tw:flex-none tw:place-items-center tw:bg-ink tw:font-semibold u-fs-2xs tw:text-stamp-text`;
  if (!disclosure) {
    return (
      <Monogram
        img={img}
        monogram={monogram}
        className={box}
        imgClassName="tw:object-cover"
      />
    );
  }
  const { label, expanded, onToggle } = disclosure;
  return (
    <span
      className={`tw:group/row-icon tw:relative tw:grid ${size} tw:flex-none`}
    >
      <Monogram
        img={img}
        monogram={monogram}
        className={`${box} tw:transition-opacity tw:duration-150 tw:group-hover/disclosure:opacity-0 tw:group-has-focus-visible/row-icon:opacity-0`}
        imgClassName="tw:object-cover"
      />
      <IconButton
        className="ft-chev tw:absolute tw:inset-0 tw:size-full! tw:opacity-0 tw:transition-opacity tw:duration-150 tw:group-hover/disclosure:opacity-100 tw:focus-visible:opacity-100"
        aria-expanded={expanded}
        aria-label={label}
        title={label}
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
      >
        <i className="fa-solid fa-chevron-right" aria-hidden="true" />
      </IconButton>
    </span>
  );
}

export function DisclosureRow({
  label,
  expanded,
  onToggle,
  onClick,
  draggable,
  onDragStart,
  spacious = false,
  alignStart = false,
  className = "",
  children,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  onClick?: MouseEventHandler<HTMLDivElement>;
  draggable?: boolean;
  onDragStart?: DragEventHandler<HTMLDivElement>;
  spacious?: boolean;
  alignStart?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const align = alignStart ? "u-items-start" : "u-items-center";
  return (
    <DisclosureContext.Provider value={{ label, expanded, onToggle }}>
      <div
        className={`tw:group/disclosure u-flex ${align} u-gap-2 ${spacious ? "u-py-2" : "u-py-1"} ${className}`}
        onClick={onClick}
        draggable={draggable}
        onDragStart={onDragStart}
      >
        {children}
      </div>
    </DisclosureContext.Provider>
  );
}
