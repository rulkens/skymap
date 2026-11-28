/** ChoiceParamRow — a table row of kind `choice`: the label and the app's shared Select, then the
 * chosen option's credit on a line kept in place when it has none, so a choice moves nothing. */
import type { ReactNode } from 'react';
import Select from '../../../../../../src/components/common/Select/Select';
import type { ChoiceParam } from '../../../../@types/params/ChoiceParam';
import styles from './ChoiceParamRow.module.css';

export type ChoiceParamRowProps = {
  readonly param: ChoiceParam;
  readonly value: string;
  readonly onChange: (value: string) => void;
};

function ChoiceParamRow({ param, value, onChange }: ChoiceParamRowProps): ReactNode {
  const values = param.options.map((option) => option.value);
  const labels = Object.fromEntries(param.options.map((option) => [option.value, option.label]));
  const credit = param.options.find((option) => option.value === value)?.credit;
  return (
    <div className={styles.root} title={param.title}>
      <div className={styles.control}>
        <span>{param.label}</span>
        <Select
          value={value}
          options={values}
          labels={labels}
          onChange={onChange}
          aria-label={param.label}
        />
      </div>
      <small className={styles.credit} aria-hidden={credit === undefined}>
        {credit ?? ' '}
      </small>
    </div>
  );
}

export default ChoiceParamRow;
