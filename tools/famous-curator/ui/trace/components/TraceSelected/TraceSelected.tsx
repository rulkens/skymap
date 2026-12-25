import { memo } from 'react';
import type { GalaxyArmCurve } from '../../../../../../src/@types/galaxy/GalaxyArmCurve';
import { SliderRow } from '../../../components/SliderRow/SliderRow';
import styles from './TraceSelected.module.css';

type TraceSelectedProps = {
  /** Null with no arm selected: the rows stay, disabled, so nothing below them moves. */
  kind: GalaxyArmCurve['kind'] | null;
  /** The parent's number as the list shows it. */
  parent: number | null;
  /** Mean width, disc radii. */
  width: number | null;
  points: number | null;
  /** The kind of the selected outline, which its shape decides; null with none selected. */
  outline: 'bar' | 'bulge' | null;
  onKey: (key: string) => void;
  onWidth: (width: number) => void;
  onWidthEnd: () => void;
};

export const TraceSelected = memo(function TraceSelected(props: TraceSelectedProps) {
  const { kind, width } = props;
  const off = kind === null;
  return (
    <fieldset className={styles.root}>
      <legend>{props.outline ? `Selected ${props.outline}` : 'Selected arm'}</legend>
      <div className={styles.facts}>
        <button disabled={off} title="Kind (t)" onClick={() => props.onKey('t')}>
          {kind ?? 'kind'}
          <kbd>t</kbd>
        </button>
        <button disabled={off} title="Set or clear parent (q)" onClick={() => props.onKey('q')}>
          {props.parent === null ? 'no parent' : `of ${props.parent}`}
          <kbd>q</kbd>
        </button>
        <span>{props.points ?? '–'} points</span>
      </div>
      <SliderRow
        // Uncontrolled and remounted per settled value, so the thumb moves under the pointer.
        key={width ?? 'none'}
        label="width"
        readout={
          width === null ? (
            '–'
          ) : (
            <i className={styles.widthPreview} style={{ height: `${2 + width * 80}px` }} />
          )
        }
        title="Narrower, wider (- =)"
        disabled={off}
        min={0.005}
        max={0.2}
        step={0.001}
        defaultValue={width ?? 0.005}
        onChange={(e) => props.onWidth(Number(e.target.value))}
        onPointerUp={props.onWidthEnd}
        onKeyUp={props.onWidthEnd}
      />
    </fieldset>
  );
});
