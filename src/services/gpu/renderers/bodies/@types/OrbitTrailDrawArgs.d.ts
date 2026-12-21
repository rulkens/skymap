import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SampledDepthBinding } from '../../../../../@types/rendering/SampledDepthBinding';
import type { OrbitTrailImpostorDef } from './OrbitTrailImpostorDef';
import type { OccluderSpheres } from '../../../../../@types/rendering/OccluderSpheres';

/** One batch of packed orbit records plus the frame's occlusion inputs. */
export type OrbitTrailDrawArgs = {
  readonly instances: Float32Array;
  readonly count: number;
  readonly occluders: OccluderSpheres;
  readonly depth: SampledDepthBinding;
  /** The debug overlay; present only while the overlay is on. */
  readonly impostor?: Ready<OrbitTrailImpostorDef>;
};
