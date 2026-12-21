import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The ribbon pick's definition: one r32uint pipeline, its uniform block and scratch, and the segment buffer a committed meta sizes. */
export type StellarStreamsRibbonPickDef = RendererDef<
  { ribbons: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Ribbon segment records; replaced when a stream meta commits, empty before. */
    segments: BufferSlotSpec;
  }
>;
