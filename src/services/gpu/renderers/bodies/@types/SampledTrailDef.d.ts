import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { GrowableBufferSpec } from '../../../../../@types/rendering/resources/GrowableBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The sampled-trail renderer's definition: one pipeline, the occluder uniform, per-draw uniform slots, the growing shared track buffer and per-draw head records. */
export type SampledTrailDef = RendererDef<
  { trails: RenderPipelineSpec },
  {
    occluders: UniformBufferSpec;
    slots: UniformBufferSpec;
    geometry: GrowableBufferSpec;
    heads: VertexBufferSpec;
  }
>;
