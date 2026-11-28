/** ParamInfo — a row's ⓘ in the info column: the shared CompactInfoTip, opened on hover and focus. */
import type { ReactNode } from 'react';
import CompactInfoTip from '../../../../../shared/src/components/common/CompactInfoTip/CompactInfoTip';
import styles from './ParamInfo.module.css';

export type ParamInfoProps = {
  readonly name: string;
  readonly tip: string;
};

function ParamInfo({ name, tip }: ParamInfoProps): ReactNode {
  return (
    <span className={styles.root}>
      <CompactInfoTip label={tip} align="end">
        <button type="button" className={styles.icon} aria-label={`About ${name}`}>
          ⓘ
        </button>
      </CompactInfoTip>
    </span>
  );
}

export default ParamInfo;
