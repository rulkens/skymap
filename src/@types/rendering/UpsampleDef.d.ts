import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from './RendererDef';
import type { SamplerSpec } from './resources/SamplerSpec';

/** A reduced-res offscreen blitted additively into HDR: one pipeline (its fragment varies), one linear sampler. */
export type UpsampleDef = RendererDef<{ upsample: RenderPipelineSpec }, { sampler: SamplerSpec }>;
