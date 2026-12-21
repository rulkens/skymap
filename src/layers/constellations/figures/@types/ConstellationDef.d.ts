import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The figures' definition: one additive line pipeline, the unit quad, the uniform and fade blocks with their scratch, and the instance buffer a committed artifact sizes. */
export type ConstellationDef = RendererDef<
  { lines: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    fade: UniformBufferSpec;
    uniformScratch: FloatScratchSpec;
    fadeScratch: FloatScratchSpec;
    quad: MeshBuffersSpec;
    instances: BufferSlotSpec;
  }
>;
