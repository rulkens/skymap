/** CellStatus — the cell scene's quiet note in the free view when its data is not there to draw:
 * the local-only bake is missing (a fresh clone), or it failed to load. */
import type { ReactNode } from 'react';
import type { CellSlice } from '../../../@types/state/CellSlice';
import styles from './CellStatus.module.css';

export type CellStatusProps = {
  readonly status: CellSlice['status'];
  readonly error: string | null;
  /** The placement, owned by the layout that hosts it. */
  readonly className?: string;
};

function CellStatus({ status, error, className }: CellStatusProps): ReactNode {
  if (status !== 'missing' && status !== 'error') return null;
  return (
    <p className={`${styles.root} ${className ?? ''}`} role="status">
      {status === 'missing' ? (
        <>
          Cell data not present
          <span className={styles.detail}>
            Bake it locally with packages/eye-bench/scripts/bakeGanglionCell.py
          </span>
        </>
      ) : (
        <>
          Cell data did not load
          <span className={styles.detail}>{error}</span>
        </>
      )}
    </p>
  );
}

export default CellStatus;
