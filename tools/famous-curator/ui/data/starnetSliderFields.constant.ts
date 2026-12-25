import type { SliderField } from '../../../../packages/shared/src/@types/data/SliderField';

export const STARNET_SLIDER_FIELDS: readonly SliderField<'stride'>[] = [
  { key: 'stride', label: 'stride', min: 16, max: 512, step: 1, format: String },
];
