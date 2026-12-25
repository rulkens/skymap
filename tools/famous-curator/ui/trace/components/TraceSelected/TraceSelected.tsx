import { memo, type ReactNode } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import Slider from '../../../../../../packages/shared/src/components/common/Slider/Slider';
import styles from './TraceSelected.module.css';
import Button from '../../../../../../packages/shared/src/components/common/Button/Button';

export type TraceSelectedProps = {
  /** Null with no arm selected: the rows stay, disabled, so nothing below them moves. */
  readonly kind: GalaxyArmCurve['kind'] | null;
  /** The parent's number as the list shows it. */
  readonly parent: number | null;
  /** Mean width, disc radii. */
  readonly width: number | null;
  readonly points: number | null;
  /** The kind of the selected outline, which its shape decides; null with none selected. */
  readonly outline: 'bar' | 'bulge' | null;
  readonly onKey: (key: string) => void;
  readonly onWidth: (width: number) => void;
  readonly onWidthEnd: () => void;
};

function TraceSelected(props: TraceSelectedProps): ReactNode {
  const { kind, width } = props;
  const off = kind === null;
  return (
    <fieldset className={styles.root}>
      <legend>{props.outline ? `Selected ${props.outline}` : 'Selected arm'}</legend>
      <div className={styles.facts}>
        <Button disabled={off} title="Kind (t)" onClick={() => props.onKey('t')}>
          {kind ?? 'kind'}
          <kbd className={styles.key}>t</kbd>
        </Button>
        <Button disabled={off} title="Set or clear parent (q)" onClick={() => props.onKey('q')}>
          {props.parent === null ? 'no parent' : `of ${props.parent}`}
          <kbd className={styles.key}>q</kbd>
        </Button>
        <span>{props.points ?? '–'} points</span>
      </div>
      {/* The bar beside the slider is as tall as the arm is wide. */}
      <div
        className={styles.width}
        title="Narrower, wider (- =)"
        onPointerUp={props.onWidthEnd}
        onKeyUp={props.onWidthEnd}
      >
        <Slider
          label="width"
          disabled={off}
          min={0.005}
          max={0.2}
          step={0.001}
          value={width ?? 0.005}
          format={(v) => (width === null ? '–' : v.toFixed(3))}
          onChange={props.onWidth}
        />
        {width !== null && (
          <i className={styles.widthPreview} style={{ height: `${2 + width * 80}px` }} />
        )}
      </div>
    </fieldset>
  );
}

export default memo(TraceSelected);
