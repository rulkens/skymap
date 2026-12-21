import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { DynamicBufferSpec } from '../../../../@types/rendering/resources/DynamicBufferSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The skeleton's definition: one additive ridge pipeline, the unit quad, the uniform and fade blocks with their scratch, and the segment buffer a committed cloud sizes. */
export type FilamentDef = RendererDef<
  { ridges: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    fade: UniformBufferSpec;
    uniformScratch: ScratchSpec<Float32Array>;
    fadeScratch: ScratchSpec<Float32Array>;
    quad: MeshBuffersSpec;
    segments: DynamicBufferSpec;
  }
>;
