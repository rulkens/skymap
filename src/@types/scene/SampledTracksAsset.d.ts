import type { SampledTrail } from '../rendering/sampledTrailRenderer/SampledTrail';
import type { SampledTrack } from './SampledTrack';

/**
 * What the sampled-tracks slot commits: the parsed tracks and the trails built from them. The
 * trajectory registry holds these same track objects, so nothing may write a track or a trail
 * after parse or build.
 */
export type SampledTracksAsset = {
  readonly tracks: readonly SampledTrack[];
  readonly trails: readonly SampledTrail[];
};
