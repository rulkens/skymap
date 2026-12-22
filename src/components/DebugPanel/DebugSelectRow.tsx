/**
 * DebugSelectRow — one labelled dropdown row for a DebugPanel tuning section, for a setting that is
 * one of a few named modes. Reuses the slider row's classes so it lines up with range and colour rows.
 */

import { useId, type ReactNode } from 'react';
import DebugInfoTip from './DebugInfoTip';
import styles from './DebugSlider.module.css';

export type DebugSelectRowProps<V extends string> = {
  readonly label: string;
  readonly value: V;
  readonly options: readonly V[];
  /** Shown instead of the option's value, as the shared `Select`'s. */
  readonly labels?: Readonly<Record<V, string>>;
  readonly title?: string;
  /** Adds the ⓘ help tip at the row's end, as `DebugSlider`'s. */
  readonly info?: string;
  readonly onChange: (value: V) => void;
};

function DebugSelectRow<V extends string>({
  label,
  value,
  options,
  labels,
  title,
  info,
  onChange,
}: DebugSelectRowProps<V>): ReactNode {
  const id = useId();
  return (
    <div className={styles.root} title={title}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={info === undefined ? undefined : styles.choice}
        value={value}
        onChange={(e) => onChange(e.target.value as V)}
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {labels?.[option] ?? option}
          </option>
        ))}
      </select>
      {info !== undefined && <DebugInfoTip label={label} info={info} />}
    </div>
  );
}

export default DebugSelectRow;
