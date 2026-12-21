import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The skeleton's definition: one additive ridge pipeline, the unit quad, the uniform and fade blocks with their scratch, and the segment buffer a committed cloud sizes. */
export type FilamentDef = RendererDef<
  { ridges: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    fade: UniformBufferSpec;
    uniformScratch: FloatScratchSpec;
    fadeScratch: FloatScratchSpec;
    quad: MeshBuffersSpec;
    segments: BufferSlotSpec;
  }
>;
