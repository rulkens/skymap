import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';

/** The cloud shell's definition: an outside and an inside cull variant, one uniform buffer, the sphere, the one `clouds` map. */
export type CloudShellDef = RendererDef<
  { outside: RenderPipelineSpec; inside: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec; mesh: MeshBuffersSpec; maps: MapLayersSpec }
>;
