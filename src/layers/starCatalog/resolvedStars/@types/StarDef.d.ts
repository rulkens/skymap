import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** A resolved star: one sphere pipeline, one `TintedSphereUniforms` buffer, the UV sphere's positions. */
export type StarDef = RendererDef<
  { sphere: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; mesh: MeshBuffersSpec }
>;
