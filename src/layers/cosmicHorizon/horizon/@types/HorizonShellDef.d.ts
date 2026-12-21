import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The horizon shell's definition: one additive pipeline, its uniform block and the uniform scratch. */
export type HorizonShellDef = RendererDef<
  { shell: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: FloatScratchSpec }
>;
