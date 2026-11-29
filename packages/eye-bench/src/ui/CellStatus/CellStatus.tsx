/** CellStatus — the quiet note in the free view when a shown file is not there to draw: the
 * local-only cell bake is missing (a fresh clone), or `subject` (the cell data, the eye) failed to load. */
import type { ReactNode } from 'react';
import type { CellAssetState } from '../../../@types/state/CellAssetState';
import styles from './CellStatus.module.css';

export type CellStatusProps = {
  readonly status: CellAssetState['status'];
  readonly error: string | null;
  /** What did not load, as the note's first words. */
  readonly subject: string;
  /** The script that bakes the missing file, repo-relative. */
  readonly bakeScript: string;
  /** The placement, owned by the layout that hosts it. */
  readonly className?: string;
};

function CellStatus({ status, error, subject, bakeScript, className }: CellStatusProps): ReactNode {
  if (status !== 'missing' && status !== 'error') return null;
  return (
    <p className={`${styles.root} ${className ?? ''}`} role="status">
      {status === 'missing' ? (
        <>
          Cell data not present
          <span className={styles.detail}>Bake it locally with {bakeScript}</span>
        </>
      ) : (
        <>
          {subject} did not load
          <span className={styles.detail}>{error}</span>
        </>
      )}
    </p>
  );
}

export default CellStatus;
