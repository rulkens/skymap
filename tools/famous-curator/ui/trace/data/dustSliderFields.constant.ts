import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';

/** The dust sliders read no value out, so they carry no `format`. */
export const DUST_SLIDER_FIELDS: readonly Omit<SliderField<'dustOpacity' | 'wipe'>, 'format'>[] = [
  { key: 'dustOpacity', label: 'opacity', title: 'Dust opacity', min: 0, max: 1, step: 0.05 },
  {
    key: 'wipe',
    label: 'wipe',
    title: 'Wipe the dust away from the left (w)',
    min: 0,
    max: 1,
    step: 0.01,
  },
];
