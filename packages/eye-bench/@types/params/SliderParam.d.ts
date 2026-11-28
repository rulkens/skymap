import type { MuscleOverride } from './MuscleOverride';
import type { ParamBase } from './ParamBase';

/** A number the panel edits with a slider. `min`, `max`, `step` and `format` are the fields of the
 * shared `SliderField`, which the workbench's and the app's slider rows are also generated from. */
export type SliderParam = ParamBase & {
  readonly kind: 'slider';
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly default: number;
  /** Shown after the value; the stored value is in this unit. */
  readonly unit: string;
  /** Decimals the pill and the link keep. */
  readonly decimals: number;
  /** The muscle look constant it tunes (`muscleLookOf`); its default must make the shader's. */
  readonly muscleOverride?: MuscleOverride;
};
