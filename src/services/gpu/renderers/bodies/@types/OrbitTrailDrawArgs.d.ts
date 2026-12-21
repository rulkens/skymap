import type { SampledDepthBinding } from '../../../../../@types/rendering/SampledDepthBinding';

/** One batch of packed orbit records plus the frame's occlusion inputs. */
export type OrbitTrailDrawArgs = {
  readonly instances: Float32Array;
  readonly count: number;
  readonly occluders: { readonly count: number; readonly spheresKm: Float32Array };
  readonly depth: SampledDepthBinding;
  readonly showImpostor?: boolean;
};
