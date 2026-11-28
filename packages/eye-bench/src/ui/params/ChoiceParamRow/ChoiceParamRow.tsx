/** ChoiceParamRow — a table row of kind `choice`: the label and its ParamSelect. A choice whose
 * options carry credits keeps a line for the chosen one's, held in place when it has none, so a
 * choice moves nothing. */
import type { ReactNode } from 'react';
import type { ChoiceParam } from '../../../../@types/params/ChoiceParam';
import ParamSelect from '../ParamSelect/ParamSelect';
import styles from './ChoiceParamRow.module.css';

export type ChoiceParamRowProps = {
  readonly param: ChoiceParam;
  readonly value: string;
  readonly onChange: (value: string) => void;
};

function ChoiceParamRow({ param, value, onChange }: ChoiceParamRowProps): ReactNode {
  const credited = param.options.some((option) => option.credit !== undefined);
  const credit = param.options.find((option) => option.value === value)?.credit;
  return (
    <div className={styles.root}>
      <span className={styles.label}>{param.label}</span>
      <span className={styles.control}>
        <ParamSelect param={param} value={value} onChange={onChange} />
      </span>
      {credited && (
        <small className={styles.credit} aria-hidden={credit === undefined}>
          {credit ?? ' '}
        </small>
      )}
    </div>
  );
}

export default ChoiceParamRow;
