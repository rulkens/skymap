import type { ReactElement } from 'react';
import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import DebugSlider from '../../../../components/DebugPanel/DebugSlider';

export type AuroraSliderGroupProps<K extends string> = {
  readonly label: string;
  readonly fields: readonly SliderField<K>[];
  readonly values: Readonly<Record<K, number>>;
  readonly onChange: (key: K, value: number) => void;
};

/** One titled run of the aurora section's sliders, each with its field's help tip. */
function AuroraSliderGroup<K extends string>({
  label,
  fields,
  values,
  onChange,
}: AuroraSliderGroupProps<K>): ReactElement {
  return (
    <div role="group" aria-label={label}>
      <strong>{label}</strong>
      {fields.map((field) => (
        <DebugSlider
          key={field.key}
          label={field.label}
          value={values[field.key]}
          min={field.min}
          max={field.max}
          step={field.step}
          readout={field.format(values[field.key])}
          info={field.title}
          onChange={(value) => onChange(field.key, value)}
        />
      ))}
    </div>
  );
}

export default AuroraSliderGroup;
