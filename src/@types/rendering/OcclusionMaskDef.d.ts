import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** Occlusion mask: one pipeline and the depth-frame uniform its coverage joint binds. */
export type OcclusionMaskDef = RendererDef<
  { mask: RenderPipelineSpec },
  { depthFrame: UniformBufferSpec }
>;
