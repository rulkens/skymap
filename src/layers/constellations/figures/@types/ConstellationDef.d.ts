import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { DynamicBufferSpec } from '../../../../@types/rendering/resources/DynamicBufferSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The figures' definition: one additive line pipeline, the unit quad, the uniform and fade blocks with their scratch, and the instance buffer a committed artifact sizes. */
export type ConstellationDef = RendererDef<
  { lines: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    fade: UniformBufferSpec;
    uniformScratch: ScratchSpec<Float32Array>;
    fadeScratch: ScratchSpec<Float32Array>;
    quad: MeshBuffersSpec;
    instances: DynamicBufferSpec;
  }
>;
