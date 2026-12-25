import type { SliderField } from '../../../../../packages/shared/src/@types/data/SliderField';
import type { DiscAlignment } from '../../../@types/trace/DiscAlignment';

export const DISC_ALIGNMENT_SLIDER_FIELDS: readonly SliderField<keyof DiscAlignment>[] = [
  {
    key: 'rotationDeg',
    label: 'turn',
    title: 'Turns the trace and dust onto this photo',
    min: -180,
    max: 180,
    step: 1,
    format: (v) => `${Math.round(v)}°`,
  },
  {
    key: 'scale',
    label: 'scale',
    title: 'Scales the trace and dust onto this photo',
    min: 0.4,
    max: 2.5,
    step: 0.01,
    format: (v) => v.toFixed(2),
  },
];
