/** ToggleParamRow — a table row of kind `toggle`: the label and the shared pill, as the workbench's ToggleRow draws it. */
import type { ReactNode } from 'react';
import type { ToggleParam } from '../../../../@types/params/ToggleParam';
import styles from './ToggleParamRow.module.css';

export type ToggleParamRowProps = {
  readonly param: ToggleParam;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
};

function ToggleParamRow({ param, on, onChange }: ToggleParamRowProps): ReactNode {
  return (
    <label className={styles.root}>
      <span className={styles.label}>{param.label}</span>
      <span className={styles.control}>
        <input
          type="checkbox"
          className={styles.toggle}
          aria-label={param.label}
          checked={on}
          onChange={(e) => onChange(e.target.checked)}
        />
      </span>
    </label>
  );
}

export default ToggleParamRow;
