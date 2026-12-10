import type { SliderRowField } from '../../../../../@types/ui/SliderRowField';
import { MAX_DRAWS_PER_SECOND } from '../../../../state/view/maxDrawsPerSecond.constant';

export const DRAW_RATE_SLIDER_FIELDS: readonly SliderRowField<'drawsPerSecond'>[] = [
  {
    key: 'drawsPerSecond',
    label: 'draws / sec',
    min: 1,
    max: MAX_DRAWS_PER_SECOND,
    step: 1,
    format: (v) => v.toFixed(0),
    title:
      'How often a finished sim step redraws the view. Each redraw costs about as much as a step, so fewer redraws leave more time for steps. Moving the camera or changing a setting redraws at once, and the path tracer keeps drawing until it reaches its sample cap.',
  },
];
