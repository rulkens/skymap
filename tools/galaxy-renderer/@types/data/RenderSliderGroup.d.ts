import type { RenderSliderSpec } from './RenderSliderSpec';

/** A titled cluster of sliders, one `SliderGroup`. */
export type RenderSliderGroup = {
  readonly title: string;
  readonly sliders: readonly RenderSliderSpec[];
};
