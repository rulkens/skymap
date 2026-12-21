import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { MapLayersSpec } from '../../../../@types/rendering/resources/MapLayersSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';

/** The ring's definition: one translucent pipeline, one uniform buffer, the unit disc, the one `ring` strip. */
export type RingDef = RendererDef<
  { ring: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec; mesh: MeshBuffersSpec; maps: MapLayersSpec }
>;
