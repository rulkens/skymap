/** ColourSwatch — a colour as a chip that opens the system picker and applies while dragging, with
 * a reset in a slot kept free beside it, shown while the colour is off its default. */
import type { ReactNode } from 'react';
import ResetButton from '../ResetButton/ResetButton';
import styles from './ColourSwatch.module.css';

export type ColourSwatchProps = {
  /** What it colours, named for screen readers as "<label> colour". */
  readonly label: string;
  /** `#RRGGBB`. */
  readonly value: string;
  readonly defaultValue: string;
  readonly onChange: (value: string) => void;
  /** On a row whose part is hidden: a colour change would show nothing. */
  readonly disabled?: boolean;
};

function ColourSwatch({
  label,
  value,
  defaultValue,
  onChange,
  disabled = false,
}: ColourSwatchProps): ReactNode {
  const name = `${label} colour`;
  return (
    <span className={styles.root}>
      <span className={styles.reset}>
        {value !== defaultValue && !disabled && (
          <ResetButton label={`Reset ${name}`} onReset={() => onChange(defaultValue)} />
        )}
      </span>
      <input
        type="color"
        className={styles.swatch}
        aria-label={name}
        disabled={disabled}
        // The input holds lower case; the store's `#RRGGBB` is upper.
        value={value.toLowerCase()}
        onChange={(e) => onChange(e.target.value)}
      />
    </span>
  );
}

export default ColourSwatch;
