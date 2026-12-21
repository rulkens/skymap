import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The glint renderer's definition: one additive pipeline, a camera uniform, one fixed-capacity instance buffer. */
export type BodyGlintDef = RendererDef<
  { glints: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec; instances: VertexBufferSpec }
>;
