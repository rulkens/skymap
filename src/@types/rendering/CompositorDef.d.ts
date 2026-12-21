import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** One compositor variant: its pipeline, its own uniform buffer and the two samplers every variant binds. */
export type CompositorDef = RendererDef<
  { composite: RenderPipelineSpec },
  { uniforms: UniformBufferSpec; nearest: SamplerSpec; linear: SamplerSpec }
>;
