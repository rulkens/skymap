import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { GalaxyCatalogId } from '../../../@types/GalaxyCatalogId';

/** What a procedural-disk draw or pick needs beyond the instances; the pick supplies the frame it is picking. */
export type ProceduralDiskFrame = {
  viewProj: Float32Array;
  viewportPx: Vec2;
  camPosWorld: Readonly<Vec3>;
  pxPerRad: number;
  focusBindGroup: GPUBindGroup;
  /** The pick word's code for an instance's catalog. */
  pickCodeOf: (source: GalaxyCatalogId) => number;
};
