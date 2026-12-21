import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The orbit-trail renderer's definition: the ribbon and its debug overlay, the occluder uniform, one fixed-capacity instance buffer. */
export type OrbitTrailDef = RendererDef<
  { ribbon: RenderPipelineSpec; impostor: RenderPipelineSpec },
  { occluders: UniformBufferSpec; instances: VertexBufferSpec }
>;
