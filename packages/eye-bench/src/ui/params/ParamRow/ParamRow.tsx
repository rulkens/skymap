/** ParamRow — one table row on the panel grid: its control, then its ⓘ when the row has prose. */
import { memo, type ReactNode } from 'react';
import ParamControl, { type ParamControlProps } from '../ParamControl/ParamControl';
import ParamInfo from '../ParamInfo/ParamInfo';
import styles from './ParamRow.module.css';

export type ParamRowProps = ParamControlProps;

function ParamRow(props: ParamRowProps): ReactNode {
  const { param } = props;
  return (
    <div className={styles.root}>
      <ParamControl {...props} />
      {param.title !== undefined && <ParamInfo name={param.label} tip={param.title} />}
    </div>
  );
}

export default memo(ParamRow);
