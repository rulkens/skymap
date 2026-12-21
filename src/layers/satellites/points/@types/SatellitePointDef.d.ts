import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The satellite dots: one pipeline, the frame's uniforms and occluders, the GPU profile table,
 * and the instance buffer under key `instances` once a sweep is uploaded (it grows, so it is a
 * registry entry, not a fixed buffer).
 */
export type SatellitePointDef = RendererDef<
  { dots: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    occluders: UniformBufferSpec;
    profiles: UniformBufferSpec;
    scratch: FloatScratchSpec;
    profileScratch: FloatScratchSpec;
    instances: BufferSlotSpec;
  }
>;
