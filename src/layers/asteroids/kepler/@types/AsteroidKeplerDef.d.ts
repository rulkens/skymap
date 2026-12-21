import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The Kepler solver: one compute pipeline, its uniforms, and the uploaded catalog's buffers (slots, empty until `uploadAsteroidRows`). */
export type AsteroidKeplerDef = RendererDef<
  { solve: ComputePipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Orbital elements, first half per row; replaced by `uploadAsteroidRows`, read by the solve compute. */
    elementsA: ResizableBufferSpec;

    /** Orbital elements, second half per row; replaced by `uploadAsteroidRows`, read by the solve compute. */
    elementsB: ResizableBufferSpec;

    /** Per-row extras (magnitude, class) that the compute and dots read; replaced by `uploadAsteroidRows`. */
    extra: ResizableBufferSpec;

    /** The kept-row list, sized to the catalog by `uploadAsteroidRows`, rewritten by the solve compute each frame. */
    visible: ResizableBufferSpec;

    /** Pick tags of the kept rows, written by the solve compute beside `visible`. */
    visibleTags: ResizableBufferSpec;

    /** Indirect draw args: the compute fills the instance count, the dots draw from it. */
    draws: ResizableBufferSpec;
  }
>;
