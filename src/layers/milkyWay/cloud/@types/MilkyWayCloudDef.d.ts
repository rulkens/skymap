import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The cloud: a pipeline and a uniform buffer per pass (two writes to one buffer would both land before either pass ran), one corner quad. */
export type MilkyWayCloudDef = RendererDef<
  { stars: RenderPipelineSpec; dust: RenderPipelineSpec },
  { starUniforms: UniformBufferSpec; dustUniforms: UniformBufferSpec; corner: MeshBuffersSpec }
>;
