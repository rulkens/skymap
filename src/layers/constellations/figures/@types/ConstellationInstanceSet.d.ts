import type { ConstellationInstances } from './ConstellationInstances';

/** An artifact's instances (absolute world Mpc) plus the same-size scratch columns the per-frame camera-relative endpoints go into. */
export type ConstellationInstanceSet = ConstellationInstances & {
  readonly relativeA: Float32Array;
  readonly relativeB: Float32Array;
};
