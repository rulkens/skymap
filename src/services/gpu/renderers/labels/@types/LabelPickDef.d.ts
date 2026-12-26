import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The pick renderer's definition: one pipeline, the viewport uniform, and a quad buffer sized for every label record. */
export type LabelPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; instances: VertexBufferSpec }
>;
