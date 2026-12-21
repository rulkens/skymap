/**
 * Public handle returned by `createSelectionRingRenderer`. Mirrors the
 * shape of every other lightweight renderer in the project: explicit
 * method types, no internals leaked.
 *
 * Stateless w.r.t. selection. The renderer holds no current selection;
 * the caller passes the per-frame value to `draw`, which the pass
 * already derives fresh every frame from the selected row.
 * A renderer-held mirror would be a second copy of a value the pass
 * recomputes anyway — so `draw(selection)` takes it as an argument and
 * `null` is the no-op.
 */

import type { Vec2 } from '../../../packages/shared/src/@types/math/Vec2';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { SampledDepthSceneOcclusion } from './SampledDepthSceneOcclusion';
import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type SelectionRingRenderer = {
  /** Human-readable identifier (`'selectionRingRenderer'`). */
  readonly label: string;
  /**
   * Draw the selection halo for `selection` into an in-flight render pass.
   * `selection === null` is a no-op (nothing selected this frame).
   * `ringRadiusPx` is the final CSS-pixel radius — the caller has already
   * baked in the halo factor. `alpha` scales the whole stroke (1 = opaque);
   * it is the caller's, not the renderer's, because the reason a ring dims
   * is a layer-level fact about its subject, not about the annulus.
   * Must be called inside a `beginRenderPass`
   * block on the swap-chain texture (premultiplied-OVER expects an LDR target).
   *
   * `scene` is consumed only by an instance created with
   * `occludeAgainstScene: true`, where it fills the group(1) coverage joint so
   * fragments are attenuated by how much of the background the foreground
   * bodies already cover (that target's alpha) and by whether the sampled
   * scene depth stands in front of the subject — see lib/sceneDepth.wesl.
   * A plain instance ignores it.
   */
  draw(
    pass: GPURenderPassEncoder,
    viewProj: Float32Array,
    viewportSize: Vec2,
    pxPerRad: number,
    selection: { worldPos: Readonly<Vec3>; ringRadiusPx: number; alpha: number } | null,
    scene?: SampledDepthSceneOcclusion,
  ): void;
  /** Release all GPU resources. No-op if constructed with a null device. */
  destroy(): void;
  /** Every pipeline `draw` fetches; the pass declares them. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
};
