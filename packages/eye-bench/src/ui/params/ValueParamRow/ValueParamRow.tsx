/** ValueParamRow — a table row of kind `value`: the label and its number, in a fixed-width column so a change of digits moves nothing. */
import type { ReactNode } from 'react';
import type { ValueParam } from '../../../../@types/params/ValueParam';
import { formatParamValue } from '../../../params/utils/formatParamValue';
import styles from './ValueParamRow.module.css';

export type ValueParamRowProps = {
  readonly param: ValueParam;
  readonly value: number | null;
};

function ValueParamRow({ param, value }: ValueParamRowProps): ReactNode {
  return (
    <div className={styles.root} title={param.title}>
      <span className={styles.label}>{param.label}</span>
      <output className={styles.value}>{formatParamValue(param, value)}</output>
    </div>
  );
}

export default ValueParamRow;
