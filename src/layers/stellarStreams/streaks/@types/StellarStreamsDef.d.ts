import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The streams' definition: one billboard pipeline, a uniform block per look (two writes into
 * one buffer before a submit keep only the last), the shared scratch, and the particle buffer a
 * committed payload sizes.
 */
export type StellarStreamsDef = RendererDef<
  { streaks: RenderPipelineSpec },
  {
    streakUniforms: UniformBufferSpec;
    hazeUniforms: UniformBufferSpec;
    scratch: FloatScratchSpec;
    particles: BufferSlotSpec;
  }
>;
