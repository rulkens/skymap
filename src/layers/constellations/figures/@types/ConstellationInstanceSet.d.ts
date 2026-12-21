import type { ConstellationInstances } from './ConstellationInstances';

/** An artifact's instances (absolute world Mpc) plus the same-size scratch the per-frame camera-relative copy goes into. */
export type ConstellationInstanceSet = ConstellationInstances & {
  readonly relative: Float32Array;
};
