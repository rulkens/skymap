/** ResetButton — a group's reset as an icon in its header, named and tipped with what it resets. */
import type { ReactNode } from 'react';
import CompactInfoTip from '../../../../../shared/src/components/common/CompactInfoTip/CompactInfoTip';
import ResetIcon from '../../icons/ResetIcon/ResetIcon';
import styles from './ResetButton.module.css';

export type ResetButtonProps = {
  readonly label: string;
  readonly onReset: () => void;
};

function ResetButton({ label, onReset }: ResetButtonProps): ReactNode {
  return (
    <span className={styles.root}>
      <CompactInfoTip label={label} align="end">
        <button type="button" className={styles.button} aria-label={label} onClick={onReset}>
          <ResetIcon size={12} />
        </button>
      </CompactInfoTip>
    </span>
  );
}

export default ResetButton;
