import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';

/** Dome resample: the colour pipeline, the occlusion-mask pipeline, and the colour pass's sampler. */
export type DomeResampleDef = RendererDef<
  { colour: RenderPipelineSpec; occlusion: RenderPipelineSpec },
  { sampler: SamplerSpec }
>;
