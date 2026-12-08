import type { PerfSliderKey } from './PerfSliderKey';

/** One `render.*` slider row of the PERFORMANCE section. */
export type PerfSliderSpec = {
  readonly key: PerfSliderKey;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly format?: (value: number) => string;
  readonly info: string;
  /** The divisor knobs are integer-stepped; the rest read fractionally. */
  readonly round?: boolean;
};
