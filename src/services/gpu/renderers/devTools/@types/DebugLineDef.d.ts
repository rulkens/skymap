import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The debug-line renderer's definition: one pipeline, a camera uniform, the quad corners and the line instances. */
export type DebugLineDef = RendererDef<
  { lines: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; corners: VertexBufferSpec; instances: VertexBufferSpec }
>;
