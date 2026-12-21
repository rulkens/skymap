import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The body pick renderer's definition: a sphere pipeline and two point pipelines, per-call slots in shared buffers. */
export type BodyPickDef = RendererDef<
  { sphere: RenderPipelineSpec; points: RenderPipelineSpec; glints: RenderPipelineSpec },
  {
    sphereMesh: MeshBuffersSpec;
    sphereUniforms: UniformBufferSpec;
    pointUniforms: UniformBufferSpec;
    pointInstances: VertexBufferSpec;
  }
>;
