import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The satellite pick stamp: its own uniform and occluder buffers, so a pick never rewrites the frame's. */
export type SatellitePickDef = RendererDef<
  { pick: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; occluders: UniformBufferSpec; scratch: FloatScratchSpec }
>;
