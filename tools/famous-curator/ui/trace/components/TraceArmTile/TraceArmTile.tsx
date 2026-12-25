import { memo, useMemo, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import { KIND_COLOURS } from '../../data/kindColours.constant';
import { armThumbPath } from '../../utils/armThumbPath';
import styles from './TraceArmTile.module.css';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TraceArmTileProps = {
  readonly curve: GalaxyArmCurve;
  readonly index: number;
  /** A spur's arm, by its number on the tiles; 0 for none. */
  readonly parent: number;
  readonly hover: boolean;
  readonly selected: boolean;
  readonly onSelect: (curve: number) => void;
  readonly onHover: (curve: number | null) => void;
};

/** One arm by its own shape; memoised, so a hover renders two tiles and not the list. */
function TraceArmTile(props: TraceArmTileProps): ReactNode {
  const { curve, index } = props;
  const path = useMemo(() => armThumbPath(curve.nodes, 52, 36), [curve]);
  return (
    <li className={styles.root}>
      <Button
        data-hover={props.hover}
        aria-pressed={props.selected}
        aria-label={`${curve.kind} ${index + 1}`}
        title={props.parent === 0 ? curve.kind : `${curve.kind} of ${props.parent}`}
        onClick={() => props.onSelect(index)}
        onPointerEnter={() => props.onHover(index)}
        onPointerLeave={() => props.onHover(null)}
      >
        <svg width="52" height="36" aria-hidden="true">
          <path d={path} fill="none" stroke={KIND_COLOURS[curve.kind]} strokeWidth="1.5" />
        </svg>
        <span>{index + 1}</span>
      </Button>
    </li>
  );
}

export default memo(TraceArmTile);
