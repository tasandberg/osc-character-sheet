import type { DragEvent, MouseEvent } from "react";
import type { AttackKind } from "@domain/types";
import type { AttackMode, RollSpec } from "@domain/vm-types";
import { IconButton } from "@ui/IconButton";

type Props = {
  itemId: string;
  name: string;
  mode: AttackMode;
  onRoll?: (spec: RollSpec) => void;
  onAttack?: (
    itemId: string,
    kind: AttackKind,
    event: MouseEvent<HTMLButtonElement>,
  ) => void;
  hitDisabled?: boolean;
  canAttack?: boolean;
  attackDrag?: {
    draggable?: boolean;
    onDragStart?: (event: DragEvent<HTMLElement>) => void;
  };
};

export function AttackButtons({
  itemId,
  name,
  mode,
  onRoll,
  onAttack,
  hitDisabled = false,
  canAttack = true,
  attackDrag,
}: Props) {
  return (
    <div className="osc-attack-buttons u-flex u-gap-1">
      <IconButton
        variant="raised"
        className="vm-roll-stat wstat hit"
        data-testid={`weapon-hit-${itemId}`}
        disabled={!onRoll || hitDisabled}
        onClick={() => onRoll?.(mode.hit)}
        aria-label={`Roll to hit · ${mode.hitTip}`}
      >
        <span>Hit</span>
        <span>{mode.hitDisplay}</span>
        <span className="tag-pop" role="tooltip">
          {`Roll to hit · ${mode.hitTip}`}
        </span>
      </IconButton>
      <IconButton
        variant="raised"
        className="vm-roll-stat wstat dmg"
        disabled={!onRoll}
        onClick={() => onRoll?.(mode.dmg)}
        aria-label={`Roll damage · ${mode.dmgTip}`}
      >
        <span>Dmg</span>
        <span>{mode.dmgModDisplay}</span>
        <span className="tag-pop" role="tooltip">
          {`Roll damage · ${mode.dmgTip}`}
        </span>
      </IconButton>
      <IconButton
        variant="raised"
        className="vm-roll-stat osc-icon-tone-brass"
        data-testid={`weapon-attack-${itemId}`}
        {...(canAttack ? attackDrag : {})}
        disabled={!canAttack || !onAttack}
        onClick={(e) => onAttack?.(itemId, mode.kind, e)}
        title="Attack roll (hit + damage)"
        aria-label={`Attack with ${name}`}
      >
        <i className="fa-solid fa-dice-d20" aria-hidden="true" />
        <span>Attack</span>
      </IconButton>
    </div>
  );
}
