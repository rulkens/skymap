import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The streams' definition: one billboard pipeline, a uniform block per look (two writes into
 * one buffer before a submit keep only the last), the shared scratch, and the particle buffer a
 * committed payload sizes.
 */
export type StellarStreamsDef = RendererDef<
  { streaks: RenderPipelineSpec },
  {
    /** Uniform block of the streak look; one buffer per look, since two writes before a submit keep only the last. */
    streakUniforms: UniformBufferSpec;

    /** Uniform block of the haze look; see `streakUniforms`. */
    hazeUniforms: UniformBufferSpec;

    /** Particle records, the STRM file's bytes as read (`stellarStreamsFormat.constants.ts`); replaced when a payload commits, empty before. */
    particles: ResizableBufferSpec;
  }
>;
