import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The skeleton's definition: one additive ridge pipeline, the unit quad, the uniform and fade blocks with their scratch, and the segment buffer a committed cloud sizes. */
export type FilamentDef = RendererDef<
  { ridges: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Fade opacity block (`@group(1)`); `drawFilaments` writes it each draw. */
    fade: UniformBufferSpec;
    /** The unit quad every filament segment stretches into: 4 corners and the triangle indices. */
    quad: MeshBuffersSpec<'positions'>;

    /** Ridge segment instances; replaced when a cloud commits, rewritten each draw camera-relative. */
    segments: ResizableBufferSpec;
  }
>;
