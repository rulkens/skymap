/**
 * BlackHoleLensingRenderer — handle for the black-hole lens pass: a fullscreen
 * triangle classifying each ray as captured (black), escaping (a
 * LUT-deflected sample of the captured sky cubemap), or crossing the
 * accretion annulus (bounded-march emission), composited premultiplied-OVER
 * into the depthless `hdr` target.
 *
 * The LUT (`SchwarzschildDeflectionLut`) is built once at construction and
 * uploaded to a static `r32float` texture — `lut` is
 * exposed back so the layer can read `minImpactParamRs`/`maxImpactParamRs`/
 * `samples.length` for the uniform pack without re-deriving them.
 */

import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';
import type { SchwarzschildDeflectionLut } from './SchwarzschildDeflectionLut';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type BlackHoleLensingRenderer = LegacyRenderer & {
  /** The CPU-side LUT this renderer's texture was built from — see the module header. */
  readonly lut: SchwarzschildDeflectionLut;
  /** Every pipeline `draw` fetches. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /**
   * Draw the lens triangle into the current (depthless, premultiplied-OVER)
   * pass. `uniforms` is the packed `BlackHoleLensingUniforms`
   * (`packBlackHoleLensingUniforms`); `skyCubemapView` is this frame's
   * `dimension: 'cube'` view over the `sky-cubemap` render target
   * (`RenderTargets.cubeViewOf`) — read fresh by the caller every frame and
   * rebound here rather than cached at construction, the same reason
   * `additiveUpsample`'s bind group is rebuilt per draw (a cached bind group
   * would risk binding a view a `reconcile()` already replaced).
   */
  draw(pass: GPURenderPassEncoder, uniforms: Float32Array, skyCubemapView: GPUTextureView): void;
};
