import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';

/** The marker's definition: the dim depth-blind underlay, the depth-tested marker, one uniform buffer. */
export type TerrainPickMarkerDef = RendererDef<
  { occluded: RenderPipelineSpec; marker: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec }
>;
