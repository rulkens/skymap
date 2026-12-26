/**
 * DebugTuningSection — the shared board every `*TuningSection` instantiates:
 * `lead`, one `DebugSlider` row per field inside a `DebugSection`, then
 * `children` (MW's copy button, ZoA's colour pickers).
 * No `.module.css` — it owns no chrome; every className comes from
 * `DebugSection`/`DebugSlider`. SettingsPanel's flow sliders are
 * deliberately NOT hosted here (D10) — different chrome, different panel.
 */

import type { ReactElement, ReactNode } from 'react';
import type { SliderField } from '../../../packages/shared/src/@types/data/SliderField';
import DebugSection from './DebugSection';
import DebugSlider from './DebugSlider';

export type DebugTuningSectionProps<K extends string> = {
  readonly title: string;
  /** Initial open state, as `DebugSection`'s; closed by default. */
  readonly defaultOpen?: boolean;
  readonly fields: readonly SliderField<K>[];
  /** The settings cluster; only the row keys are read, all numeric. */
  readonly values: { [P in K]: number };
  readonly onSliderChange: (key: K, value: number) => void;
  /** Rendered BEFORE the rows: a mode select that picks them, so changing it never moves it. */
  readonly lead?: ReactNode;
  /** Per-section extras rendered AFTER the rows (copy button, colour pickers). */
  readonly children?: ReactNode;
};

function DebugTuningSection<K extends string>({
  title,
  defaultOpen,
  fields,
  values,
  onSliderChange,
  lead,
  children,
}: DebugTuningSectionProps<K>): ReactElement {
  return (
    <DebugSection title={title} defaultOpen={defaultOpen}>
      {lead}
      {fields.map((f) => (
        <DebugSlider
          key={f.key}
          label={f.label}
          value={values[f.key]}
          min={f.min}
          max={f.max}
          step={f.step}
          readout={f.format(values[f.key])}
          title={f.title}
          onChange={(v) => onSliderChange(f.key, v)}
        />
      ))}
      {children}
    </DebugSection>
  );
}

export default DebugTuningSection;
