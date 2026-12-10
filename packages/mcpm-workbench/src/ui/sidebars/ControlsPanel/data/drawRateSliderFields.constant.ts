import type { SliderRowField } from '../../../../../@types/ui/SliderRowField';

export const DRAW_RATE_SLIDER_FIELDS: readonly SliderRowField<'drawsPerSecond'>[] = [
  {
    key: 'drawsPerSecond',
    label: 'draws / sec',
    min: 1,
    max: 30,
    step: 1,
    format: (v) => v.toFixed(0),
    title:
      'How often the view redraws while the sim runs. Each draw costs about as much as a sim step, so fewer draws per second means more steps per second. Moving the camera always draws at full rate.',
  },
];
