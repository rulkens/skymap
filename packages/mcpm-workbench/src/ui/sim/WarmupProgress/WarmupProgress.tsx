/**
 * WarmupProgress — the frozen-deposit warm-up under its toggle: "warming up 23 / 60"
 * over a thin bar. The sim does not step until it completes, so this row is what says
 * why the step counter stands still.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { DepositWarmup } from '../../../../@types/sim/DepositWarmup';
import PanelRow from '../../panel/PanelRow/PanelRow';
import styles from './WarmupProgress.module.css';

export type WarmupProgressProps = {
  readonly warmup: DepositWarmup;
};

function WarmupProgress({ warmup: { done, total } }: WarmupProgressProps): ReactNode {
  return (
    <PanelRow>
      <div
        className={styles.root}
        role="progressbar"
        aria-label="Deposit warm-up"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        style={{ '--fill': done / total } as CSSProperties}
      >
        <span className={styles.label}>
          warming up {done} / {total}
        </span>
        <div className={styles.track}>
          <div className={styles.fill} />
        </div>
      </div>
    </PanelRow>
  );
}

export default WarmupProgress;
