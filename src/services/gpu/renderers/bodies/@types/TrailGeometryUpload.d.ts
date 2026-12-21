import type { SampledTrail } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTrailGeometry } from '../../../../../@types/rendering/sampledTrailRenderer/SampledTrailGeometry';

/** What `uploadTrailGeometry` last put in a renderer's track buffer: the tracks, and where each piece starts. */
export type TrailGeometryUpload = {
  readonly tracks: readonly SampledTrail[];
  readonly firstVertex: ReadonlyMap<SampledTrailGeometry, number>;
};
