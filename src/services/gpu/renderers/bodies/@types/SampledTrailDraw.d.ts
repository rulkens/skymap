import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { SampledTrailGeometry } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrailGeometry';

/** One trail piece to draw this view; its index in the list is its uniform slot. */
export type SampledTrailDraw = {
  readonly piece: SampledTrailGeometry;
  readonly color: Readonly<Vec3>;
  readonly opacity: number;
  readonly segmentCount: number;
  /** The piece's centre body; vertices and the shader's eye are both relative to it. */
  readonly centreMpc: Readonly<Vec3>;
  /** End the trail on the body's live position, or null. */
  readonly headMpc: Readonly<Vec3> | null;
  readonly fadeMpc: Readonly<Vec3>;
  readonly fadeRadiusMpc: number;
};
