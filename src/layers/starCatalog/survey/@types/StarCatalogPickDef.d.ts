import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The survey's pick twin: one pipeline and its own `StarUniforms` (`pickPass = 1`), so a pick draw never scribbles on the visual camera buffer. */
export type StarCatalogPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  { uniforms: UniformBufferSpec }
>;
