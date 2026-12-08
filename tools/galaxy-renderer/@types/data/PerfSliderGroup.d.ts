import type { PerfSliderSpec } from './PerfSliderSpec';

/** A titled cluster of PERFORMANCE sliders, one `SliderGroup`. */
export type PerfSliderGroup = {
  readonly title: string;
  readonly sliders: readonly PerfSliderSpec[];
};
