/**
 * CloudShellRenderer: the body-agnostic translucent cloud shell above a planet's
 * opaque surface. One closed unit sphere textured by an equirectangular grey
 * coverage map (`r8unorm`), riding the host's `composeBodyMvp` frame (scaled to
 * the shell radius by the caller), so `draw` needs no body identity.
 */

import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { LegacyRenderer } from '../../../../@types/rendering/LegacyRenderer';

export type CloudShellRenderer = LegacyRenderer & {
  /** What `draw` fetches with `pipeline()`; the pass declares them. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /** Swap in the grey cloud map (own copy; `.r` is the coverage). Resolves once the mips are filled and the map is bound. */
  setTexture(bitmap: ImageBitmap): Promise<void>;
  /** Destroy the map (no-op if none); the zero-coverage placeholder binds again. */
  clearTexture(): void;
  /**
   * Draw the shell for one `CloudShellUniforms` record (80 B). `inside` (camera
   * below the shell radius) selects the front-cull pipeline: the outside
   * pipeline's back-cull discards every triangle once the camera is inside.
   * `mirrored` = `viewFlipsWinding`, which swaps the two.
   */
  draw(
    pass: GPURenderPassEncoder,
    uniforms: Float32Array,
    inside: boolean,
    mirrored: boolean,
  ): void;
};
