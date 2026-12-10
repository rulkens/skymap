/**
 * FrozenDepositStatusIcon — the Frozen deposit subsection's state at a glance: dim while
 * the deposit runs live, pulsing while the warm-up converges the field, steady in the
 * accent colour once the field is held. The words ride on the role="img" name, so the
 * state shows without colour or motion.
 */
import type { ReactNode } from 'react';
import type { SimStepMode } from '../../../../@types/sim/SimStepMode';
import SnowflakeIcon from '../../../../../../src/components/icons/SnowflakeIcon/SnowflakeIcon';
import { FROZEN_DEPOSIT_STATE_LABELS } from './data/frozenDepositStateLabels.constant';
import styles from './FrozenDepositStatusIcon.module.css';

export type FrozenDepositStatusIconProps = {
  readonly size: number;
  readonly mode: SimStepMode;
};

function FrozenDepositStatusIcon({ size, mode }: FrozenDepositStatusIconProps): ReactNode {
  return (
    <span
      className={styles.root}
      data-mode={mode}
      role="img"
      aria-label={FROZEN_DEPOSIT_STATE_LABELS[mode]}
      title={FROZEN_DEPOSIT_STATE_LABELS[mode]}
    >
      <SnowflakeIcon size={size} />
    </span>
  );
}

export default FrozenDepositStatusIcon;
