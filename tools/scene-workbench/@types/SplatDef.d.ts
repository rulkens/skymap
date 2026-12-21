import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';

/** Gaussian splats as covariance-projected quads, one pipeline per SH degree, blended back-to-front over the lidar depth. */
export type SplatDef = RendererDef<
  { deg0: RenderPipelineSpec; deg1: RenderPipelineSpec },
  Record<never, never>
>;
