import type { ReactNode } from 'react';
import type { RecipeDisk } from '../../../plugin/recipe';
import {
  DEPROJECT_MIN_AXIS_RATIO,
  DEFAULT_DISK_MARGIN,
} from '../../../../../src/data/galaxyCatalog/famousCalibration';
import SliderRow from '../SliderRow/SliderRow';
import styles from './DiskControls.module.css';

export type DiskControlsProps = {
  readonly disk: RecipeDisk | undefined;
  /** Catalog-derived b/a from the seed's HyperLEDA enrichment. */
  readonly catalogAxisRatio: number | undefined;
  readonly onDiskChange: (d: RecipeDisk) => void;
};

/**
 * The "Deproject to face-on" toggle, its sky margin and the b/a the pipeline will use
 * (disk, else catalog, else 1); nothing until a disk is drawn.
 *
 * @note DEPROJECT_MIN_AXIS_RATIO only warns. Turning the stored value off during render would loop.
 */
function DiskControls(props: DiskControlsProps): ReactNode {
  const { disk, catalogAxisRatio, onDiskChange } = props;

  // No disk drawn → nothing to configure.
  if (disk === undefined) return null;

  // Resolved b/a: user override > catalog > assume round (1).
  const effectiveAxisRatio = disk.axisRatio ?? catalogAxisRatio ?? 1;
  const veryEdgeOn = effectiveAxisRatio < DEPROJECT_MIN_AXIS_RATIO;

  return (
    <fieldset className={styles.root}>
      <legend>Disk</legend>
      <label htmlFor="disk-deproject" className={styles.check}>
        <input
          id="disk-deproject"
          type="checkbox"
          checked={disk.deproject}
          onChange={(e) => onDiskChange({ ...disk, deproject: e.target.checked })}
        />
        Deproject to face-on
      </label>
      {/* Sky-padding slider — only meaningful for the deproject crop, so it is
          hidden until deproject is on.  Falls back to the shared default when
          the disk has no stored margin yet. */}
      {disk.deproject === true && (
        <SliderRow
          label="Margin"
          data-testid="margin-slider"
          min={0}
          max={1}
          step={0.05}
          value={disk.margin ?? DEFAULT_DISK_MARGIN}
          onChange={(e) => onDiskChange({ ...disk, margin: Number(e.target.value) })}
        />
      )}
      {veryEdgeOn && (
        <p className={styles.note} data-testid="deproject-warning">
          Very edge-on (b/a {effectiveAxisRatio.toFixed(2)}) — deprojection will stretch the minor
          axis heavily.
        </p>
      )}
      {/* Resolved b/a readout — shows the maintainer exactly which value the
          pipeline will use when deprojecting, including the catalog fallback. */}
      <span className={styles.ratio}>
        b/a {effectiveAxisRatio.toFixed(2)}
        {disk.axisRatio === undefined && catalogAxisRatio !== undefined ? ' (catalog)' : ''}
      </span>
    </fieldset>
  );
}

export default DiskControls;
