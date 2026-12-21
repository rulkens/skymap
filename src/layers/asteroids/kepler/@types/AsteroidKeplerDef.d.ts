import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The Kepler solver: one compute pipeline, its uniforms, and the uploaded catalog's buffers (slots, empty until `uploadAsteroidRows`). */
export type AsteroidKeplerDef = RendererDef<
  { solve: ComputePipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: FloatScratchSpec;
    elementsA: BufferSlotSpec;
    elementsB: BufferSlotSpec;
    extra: BufferSlotSpec;
    visible: BufferSlotSpec;
    visibleTags: BufferSlotSpec;
    draws: BufferSlotSpec;
  }
>;
