import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/**
 * The film look's streak and veil stages, a renderer of their own so a look with them off
 * compiles none of them. `copy` is the fold pipeline used to seed the band.
 */
export type BloomFilmDef = RendererDef<
  {
    copy: RenderPipelineSpec;
    band: RenderPipelineSpec;
    streak: RenderPipelineSpec;
    veil: RenderPipelineSpec;
  },
  { uniforms: UniformBufferSpec; sampler: SamplerSpec }
>;
