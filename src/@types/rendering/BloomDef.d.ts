import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** The always-on bloom stages. `uniforms` is one buffer cut into a 256 B slot per draw (`BLOOM_SLOTS`). */
export type BloomDef = RendererDef<
  {
    bright: RenderPipelineSpec;
    downsample: RenderPipelineSpec;
    upsample: RenderPipelineSpec;
    fold: RenderPipelineSpec;
  },
  { uniforms: UniformBufferSpec; sampler: SamplerSpec }
>;
