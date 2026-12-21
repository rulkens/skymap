import type { Ready } from '../../../../../@types/rendering/Ready';
import type { SampledDepthBinding } from '../../../../../@types/rendering/SampledDepthBinding';
import type { OrbitTrailImpostorDef } from './OrbitTrailImpostorDef';

/** One batch of packed orbit records plus the frame's occlusion inputs. */
export type OrbitTrailDrawArgs = {
  readonly instances: Float32Array;
  readonly count: number;
  readonly occluders: { readonly count: number; readonly spheresKm: Float32Array };
  readonly depth: SampledDepthBinding;
  /** The debug overlay; present only while the overlay is on. */
  readonly impostor?: Ready<OrbitTrailImpostorDef>;
};
