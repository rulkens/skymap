import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';

/** Earth's definition: a pipeline per cull variant, one uniform buffer, the cube-sphere, the map layers. */
export type EarthDef = RendererDef<
  { back: RenderPipelineSpec; front: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec; mesh: MeshBuffersSpec; maps: MapLayersSpec }
>;
