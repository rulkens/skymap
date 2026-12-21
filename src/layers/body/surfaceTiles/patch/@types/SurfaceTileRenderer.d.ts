import type { Renderer } from '../../../../../@types/rendering/Renderer';
import type { SurfaceTileDrawArgs } from './SurfaceTileDrawArgs';

export type SurfaceTileRenderer = Renderer & {
  /**
   * Rebuild the per-frame `PatchInstance` buffer from `args.tiles` and issue
   * one instanced indexed draw. No-op if `tiles` is empty. The first call with tiles starts
   * the pipeline compile and draws nothing until it lands.
   */
  draw(pass: GPURenderPassEncoder, args: SurfaceTileDrawArgs): void;
  /** Starts the pipeline compile if it has not started; the planner calls it when tiles are wanted, so `pending` is true in the same pass. */
  ensureCompiling(): void;
  /** True while the pipelines compile; the planner votes `loading` on it. */
  readonly pending: boolean;
  /** A 1 × 1 byte-0 texture: the horizon atlas for a body with no horizon lane (fully lit). */
  readonly horizonStandInView: GPUTextureView;
};
