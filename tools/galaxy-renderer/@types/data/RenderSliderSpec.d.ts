import type { SliderField } from '../../../../packages/shared/src/@types/data/SliderField';
import type { RenderSliderKey } from './RenderSliderKey';

/**
 * One slider row of a render-settings section. `bag` names the store slice the
 * knob lives in, so one renderer dispatches `lodPatched` or `renderPatched`.
 */
export type RenderSliderSpec = (
  | (SliderField<'lodApparent'> & { readonly bag: 'lod' })
  | (SliderField<RenderSliderKey> & { readonly bag: 'render' })
) & {
  readonly info: string;
  /** Integer-stepped knobs (the divisors) snap on write; the rest read fractionally. */
  readonly round?: boolean;
};
