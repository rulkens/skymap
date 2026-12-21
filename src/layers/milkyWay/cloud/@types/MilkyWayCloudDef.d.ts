import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The cloud: a draw pipeline and a uniform buffer per pass (two writes to one buffer would both
 * land before either pass ran), one corner quad, and the two generation compute pipelines with
 * their uniform buffer.
 */
export type MilkyWayCloudDef = RendererDef<
  {
    stars: RenderPipelineSpec;
    dust: RenderPipelineSpec;
    generateStars: ComputePipelineSpec;
    generateDust: ComputePipelineSpec;
  },
  {
    starUniforms: UniformBufferSpec;
    dustUniforms: UniformBufferSpec;
    /** The billboard quad each star or dust particle is drawn as: 4 corners and the triangle indices. */
    corner: MeshBuffersSpec<'positions'>;
    generationUniforms: UniformBufferSpec;
  }
>;
