import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The shell's definition: one pipeline per mesh dtype (the vertex format is the dtype's own),
 * its uniform block and scratch, and the three buffers a committed mesh fills.
 */
export type LocalBubbleDef = RendererDef<
  { f16: RenderPipelineSpec; f32: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Shell vertex positions; filled when a mesh commits, empty before. */
    positions: ResizableBufferSpec;

    /** Shell vertex normals; filled with `positions` when a mesh commits. */
    normals: ResizableBufferSpec;

    /** Shell triangle indices; filled with `positions` when a mesh commits. */
    indices: ResizableBufferSpec;
  }
>;
