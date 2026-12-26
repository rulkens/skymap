import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';

/** What an extincted draw binds: the view's extinction row and the law's per-channel kRgb for this frame's settings. */
export type ExtinctionInput = {
  readonly row: GPUTextureView;
  readonly kRgb: Vec3;
};
