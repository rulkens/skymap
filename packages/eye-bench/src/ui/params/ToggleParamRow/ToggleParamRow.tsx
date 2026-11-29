/** ToggleParamRow — a table row of kind `toggle`: the label and the shared pill, as the workbench's
 * ToggleRow draws it, and a part's colour swatch before the pill when it has one. `inHeader` draws
 * the pill and swatch alone, for a fold header that shows the label itself; `disabled` greys a row
 * whose parent is off. */
import { useId, type ReactNode } from 'react';
import cx from 'classnames';
import type { ToggleParam } from '../../../../@types/params/ToggleParam';
import styles from './ToggleParamRow.module.css';

export type ToggleParamRowProps = {
  readonly param: ToggleParam;
  readonly on: boolean;
  readonly onChange: (on: boolean) => void;
  readonly swatch?: ReactNode;
  readonly disabled?: boolean;
  readonly inHeader?: boolean;
};

function ToggleParamRow({
  param,
  on,
  onChange,
  swatch,
  disabled = false,
  inHeader = false,
}: ToggleParamRowProps): ReactNode {
  // Named, so a click on the swatch or its reset inside the label leaves the pill alone.
  const id = useId();
  const control = (
    <span className={cx(styles.control, inHeader && disabled && styles.off)}>
      {swatch}
      <input
        id={id}
        type="checkbox"
        className={styles.toggle}
        aria-label={param.label}
        checked={on}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </span>
  );
  if (inHeader) return control;
  return (
    <label className={cx(styles.root, disabled && styles.off)} htmlFor={id}>
      <span className={styles.label}>{param.label}</span>
      {control}
    </label>
  );
}

export default ToggleParamRow;
