import type { ParamBase } from './ParamBase';

/** A number the panel only shows: the camera, written by gestures, or a pass measurement, written
 * by the frame loop. Its range clamps whoever writes it. */
export type ValueParam = ParamBase & {
  readonly kind: 'value';
  readonly min: number;
  readonly max: number;
  /** Null for a measurement nothing has read yet. */
  readonly default: number | null;
  readonly unit: string;
  readonly decimals: number;
  /** Wraps into (min, max] instead of clamping: a heading. */
  readonly wraps?: boolean;
};
