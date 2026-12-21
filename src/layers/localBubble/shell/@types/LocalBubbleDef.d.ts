import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { DynamicBufferSpec } from '../../../../@types/rendering/resources/DynamicBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';

/**
 * The shell's definition: one pipeline per mesh dtype (the vertex format is the dtype's own),
 * its uniform block and scratch, and the three buffers a committed mesh fills.
 */
export type LocalBubbleDef = RendererDef<
  { f16: RenderPipelineSpec; f32: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: ScratchSpec<Float32Array>;
    positions: DynamicBufferSpec;
    normals: DynamicBufferSpec;
    indices: DynamicBufferSpec;
  }
>;
