/**
 * FieldDirectionCache — the GPU half of the direction cache: three cubes
 * around one eye (dust tau, smooth field, DIG), the scratch transmit a face
 * under construction reads, and the pass that resamples a cube into its live
 * target. It owns no policy: `stepFieldCacheState` decides what to allocate,
 * build and serve, and the host encodes the face steps through the renderer.
 */
import type { CubeFace } from '../../../../../@types/rendering/CubeFace';
import type { FieldCacheTier } from './FieldCacheTier';
import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';

export type FieldDirectionCache = {
  /** Allocate the three cubes at these face sizes, dropping any it holds. */
  allocate(faceSizes: Readonly<Record<FieldCacheTier, number>>): void;
  /**
   * What one face's steps render into, after `allocate`: its three cube
   * layers and the scratch transmit, which is made on first use. `shells` and
   * `young` alias the dig layer; no face step encodes them.
   */
  faceTargets(face: CubeFace): GalaxyFieldRenderTargets;
  /** Free the scratch transmit, once the last step is submitted. */
  releaseScratch(): void;
  /** One pass per tier, each filling that tier's live target from its cube along `camera`'s rays. */
  encodeResample(
    encoder: GPUCommandEncoder,
    input: {
      readonly tiers: readonly FieldCacheTier[];
      readonly camera: FieldView;
      /** Live exposure × galaxy weight; the emission cubes are baked at 1. */
      readonly emissionGain: number;
      readonly targets: GalaxyFieldRenderTargets;
      readonly timestampWrites?: (tier: FieldCacheTier) => GPURenderPassTimestampWrites | undefined;
    },
  ): void;
  /** Free the cubes and the scratch. Idempotent. */
  release(): void;
  /** Texture bytes held now. */
  readonly bytes: number;
};
