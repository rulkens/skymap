/**
 * Compositor — unified factory for all "merge offscreen texture into target" pipelines.
 *
 * The Compositor fetches its pipelines, keyed by (blend, dstFormat, film), from the
 * per-device pipeline cache. Each caller supplies a source
 * texture view, a blend mode, and optional tone-mapping parameters. When `tone` is
 * non-null, the draw call applies the shared `lib/tonemap.wesl` shader library to
 * compress HDR into the destination format. In phase 2 (CompositeStep as data),
 * tone-mapping will be baked into the animation sequence itself, decoupling it from
 * per-draw parameters.
 */

import type { CompositeBlend } from './CompositeBlend';
import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ToneMap } from './ToneMap';

export type Compositor = {
  /** Identifies this Compositor in debug output. Not a `Renderer`: its pipelines are per (blend, format, film) variant, checked by the executor step. */
  readonly label: string;
  /**
   * Composite the source texture onto the target within the given render pass.
   *
   * The implementation fetches the pipeline for (blend, dstFormat, film), which must be ready. When `tone` is non-null, the tone-map curve and
   * exposure are applied; when null, the source is treated as already LDR and
   * passed through unchanged.
   *
   * `dstFormat` is the format of the render pass's colour attachment, supplied
   * by the caller because a render-pass encoder cannot be queried for its own
   * target format. It is threaded from the composite's *dest target*, NOT
   * derived from the blend — the same blend (`over`) can target either the
   * swap chain or the HDR buffer, and the pipeline's baked target format has to
   * match whichever attachment the pass actually carries.
   *
   * @param pass       GPU render pass encoder (assumed to have a color
   *                   attachment ready to receive the composite result).
   * @param src        Texture view containing the source to composite.
   * @param blend      Blend mode (determines how src combines with the target).
   * @param tone       Tone-mapping parameters, or null for LDR pass-through.
   * @param dstFormat  Colour-attachment format of `pass` — the dest target's
   *                   format; the second half of the pipeline cache key.
   */
  draw(
    pass: GPURenderPassEncoder,
    src: GPUTextureView,
    blend: CompositeBlend,
    tone: ToneMap | null,
    dstFormat: GPUTextureFormat,
  ): void;
  /**
   * The pipeline `draw` fetches for these arguments. The executor checks it ready before the
   * step, so a variant compiles the first frame a step needs it (film is a per-frame toggle).
   */
  pipelineSpec(
    blend: CompositeBlend,
    tone: ToneMap | null,
    dstFormat: GPUTextureFormat,
  ): RenderPipelineSpec;
  /** Tear down — releases GPU resources (pipelines, bind groups, uniform buffers). */
  destroy(): void;
};
