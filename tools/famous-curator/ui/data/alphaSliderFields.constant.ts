import type { SliderField } from '../../../../packages/shared/src/@types/data/SliderField';
import type { AlphaParams } from '../state';

export const ALPHA_SLIDER_FIELDS: readonly SliderField<keyof AlphaParams>[] = [
  { key: 'blackPoint', label: 'black point', min: 0, max: 50, step: 1, format: String },
  { key: 'whitePoint', label: 'white point', min: 180, max: 255, step: 1, format: String },
  { key: 'gamma', label: 'gamma', min: 0.3, max: 2, step: 0.05, format: (v) => v.toFixed(2) },
];
