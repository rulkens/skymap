import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';

/** The light-time spheres' definition: one additive pipeline, one uniform buffer. */
export type LightTimeSpheresDef = RendererDef<
  { spheres: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec }
>;
