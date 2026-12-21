import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { ByteScratchSpec } from '../../../../../@types/rendering/resources/ByteScratchSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VertexBufferSpec } from '../../../../../@types/rendering/resources/VertexBufferSpec';

/** The sampled-trail renderer's definition: one pipeline, the occluder uniform, per-draw uniform slots, the growing shared track buffer and per-draw head records. */
export type SampledTrailDef = RendererDef<
  { trails: RenderPipelineSpec },
  {
    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw. */
    occluders: UniformBufferSpec;

    /** One 256-byte uniform slot per draw, written and bound with a dynamic offset by `drawSampledTrails`. */
    slots: UniformBufferSpec;

    /** The tracks' vertices; `uploadTrailGeometry` rewrites it when the tracks change and grows it as needed. */
    geometry: ResizableBufferSpec;

    /** Two head vertices per draw slot, rewritten by `drawSampledTrails` each draw. */
    heads: VertexBufferSpec;

    /** CPU image of one head record, packed per draw before the `heads` upload. */
    headScratch: FloatScratchSpec;

    /** The eye split into f32 hi and lo halves, refilled per draw. */
    eyeHiLo: FloatScratchSpec;
    /** Three f64 (read as a Float64Array): the eye relative to a draw's centre. */
    eyeRel: ByteScratchSpec;
    /** Three f64: the camera in Mpc. */
    eyeMpc: ByteScratchSpec;

    /** The fade centre relative to the eye in km, refilled per draw. */
    fadeRelKm: FloatScratchSpec;
  }
>;
