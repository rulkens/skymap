import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The asteroid dots' definition: one pipeline, and the frame's uniforms with the occluder buffer beside them. */
export type AsteroidPointDef = RendererDef<
  { dots: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; occluders: UniformBufferSpec; scratch: FloatScratchSpec }
>;
