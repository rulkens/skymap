import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The Kepler solver: one compute pipeline, its uniforms, and the uploaded catalog's buffers (slots, empty until `uploadAsteroidRows`). */
export type AsteroidKeplerDef = RendererDef<
  { solve: ComputePipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Orbital elements, first half per row; replaced by `uploadAsteroidRows`, read by the solve compute. */
    elementsA: BufferSlotSpec;

    /** Orbital elements, second half per row; replaced by `uploadAsteroidRows`, read by the solve compute. */
    elementsB: BufferSlotSpec;

    /** Per-row extras (magnitude, class) that the compute and dots read; replaced by `uploadAsteroidRows`. */
    extra: BufferSlotSpec;

    /** The kept-row list, sized to the catalog by `uploadAsteroidRows`, rewritten by the solve compute each frame. */
    visible: BufferSlotSpec;

    /** Pick tags of the kept rows, written by the solve compute beside `visible`. */
    visibleTags: BufferSlotSpec;

    /** Indirect draw args: the compute fills the instance count, the dots draw from it. */
    draws: BufferSlotSpec;
  }
>;
