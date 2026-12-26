import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';
import type { UniformBufferSpec } from './resources/UniformBufferSpec';

/** `UpsampleDef` plus the dust law's kRgb (`@group(1)`), rewritten by every draw. */
export type ExtinctedUpsampleDef = RendererDef<
  { upsample: RenderPipelineSpec },
  { sampler: SamplerSpec; extinctionKRgb: UniformBufferSpec }
>;
