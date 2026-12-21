import type { LegacyRenderer } from '../../../../../@types/rendering/LegacyRenderer';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { SurfaceTileDrawArgs } from './SurfaceTileDrawArgs';

export type SurfaceTileRenderer = LegacyRenderer & {
  /**
   * Rebuild the per-frame `PatchInstance` buffer from `args.tiles` and issue
   * one instanced indexed draw. No-op if `tiles` is empty. Fetches its pipelines with `pipeline()`, so the pass must declare `pipelineSpecs`.
   */
  draw(pass: GPURenderPassEncoder, args: SurfaceTileDrawArgs): void;
  /** Every pipeline `draw` can use: both culls of every shader variant. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /** Every pipeline `draw` can use: both culls of every shader variant. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
  /** A 1 × 1 byte-0 texture: the horizon atlas for a body with no horizon lane (fully lit). */
  readonly horizonStandInView: GPUTextureView;
};
