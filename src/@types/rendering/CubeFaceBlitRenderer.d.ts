/**
 * CubeFaceBlitRenderer — paints one capture face with a cube sampled through a
 * basis: the once-baked solar-system sky laid under a probe's own capture, so
 * the probe's host is drawn over a sky rather than over black.
 */

import type { Mat3 } from '../math/Mat3';
import type { LegacyRenderer } from './LegacyRenderer';
import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export type CubeFaceBlitRenderer = LegacyRenderer & {
  /** `basis`: world-from-view columns (right, up, back) — the face ctx's `cam.poseBasis`. */
  draw(pass: GPURenderPassEncoder, basis: Readonly<Mat3>, cube: GPUTextureView): void;
  /** Every pipeline `draw` fetches; the pass declares them. */
  readonly pipelineSpecs: readonly RenderPipelineSpec[];
};
