import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { FloatScratchSpec } from './resources/FloatScratchSpec';
import type { SamplerSpec } from './resources/SamplerSpec';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** Cube face blit: one pipeline, the basis uniform, the linear sampler. */
export type CubeFaceBlitDef = RendererDef<
  { blit: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec; sampler: SamplerSpec }
>;
