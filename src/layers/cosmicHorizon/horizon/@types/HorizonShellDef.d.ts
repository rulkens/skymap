import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { HorizonShellScratch } from './HorizonShellScratch';

/** The horizon shell's definition: one additive pipeline, its uniform block and the uniform scratch. */
export type HorizonShellDef = RendererDef<
  { shell: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; scratch: ScratchSpec<HorizonShellScratch> }
>;
