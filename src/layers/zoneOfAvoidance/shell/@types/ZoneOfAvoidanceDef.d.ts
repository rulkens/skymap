import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The band's definition: the visual and pick pipelines share one uniform block and its scratch. */
export type ZoneOfAvoidanceDef = RendererDef<
  { band: RenderPipelineSpec; pick: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec }
>;
