import type { InputHTMLAttributes, ReactNode } from 'react';
import styles from './SliderRow.module.css';

export type SliderRowProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  readonly label: string;
  /** What the value reads as beside the label. */
  readonly readout?: ReactNode;
};

/** The curator's one slider row: label, value, range. */
function SliderRow({ label, readout, ...input }: SliderRowProps): ReactNode {
  return (
    <label className={styles.root}>
      {label}
      <span>{readout}</span>
      <input type="range" aria-label={label} {...input} />
    </label>
  );
}

export default SliderRow;
