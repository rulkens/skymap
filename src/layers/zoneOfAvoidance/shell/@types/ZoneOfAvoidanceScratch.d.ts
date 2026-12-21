import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import type { ImagePlaneBasis } from '../../../../@types/camera/pose/ImagePlaneBasis';

/** The band's per-draw working memory, allocated once: the uniform words (f32 and u32 views of one buffer) and the camera-basis vectors. */
export type ZoneOfAvoidanceScratch = {
  readonly f32: Float32Array;
  readonly u32: Uint32Array;
  readonly fwd: Vec3;
  readonly rayAxis: Vec3;
  readonly upRef: Vec3;
  readonly basis: ImagePlaneBasis;
};
