import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../../@types/rendering/resources/BufferSlotSpec';
import type { ByteScratchSpec } from '../../../../../@types/rendering/resources/ByteScratchSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The sampled-trail renderer's definition: one pipeline, the occluder uniform, per-draw uniform slots, the growing shared track buffer and per-draw head records. */
export type SampledTrailDef = RendererDef<
  { trails: RenderPipelineSpec },
  {
    occluders: UniformBufferSpec;
    slots: UniformBufferSpec;
    geometry: BufferSlotSpec;
    heads: VertexBufferSpec;
    uniformScratch: FloatScratchSpec;
    headScratch: FloatScratchSpec;
    eyeHiLo: FloatScratchSpec;
    /** Three f64 (read as a Float64Array): the eye relative to a draw's centre. */
    eyeRel: ByteScratchSpec;
    /** Three f64: the camera in Mpc. */
    eyeMpc: ByteScratchSpec;
    fadeRelKm: FloatScratchSpec;
  }
>;
