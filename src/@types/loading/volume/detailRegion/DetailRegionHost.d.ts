import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { DetailRegionFrame } from './DetailRegionFrame';

/** At most one detail region per pyramid field; the one caller of each field's attach sink. */
export type DetailRegionHost<Id extends string> = {
  /** Create, keep or tear down each field's region against `wanted` (field id → K), then run each. */
  frame(
    wanted: ReadonlyMap<Id, number>,
    eye: Readonly<Vec3>,
    /** The largest target pxPerRad of the frame's views: each region's `gateVox`. */
    gatePxPerRad: number,
    frameIndex: number,
    nowMs: number,
  ): DetailRegionFrame<Id>;
  destroy(): void;
};
