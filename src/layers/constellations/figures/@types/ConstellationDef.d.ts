import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { MeshBuffersSpec } from '../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The figures' definition: one additive line pipeline, the unit quad, the uniform and fade blocks with their scratch, and the instance buffer a committed artifact sizes. */
export type ConstellationDef = RendererDef<
  { lines: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Fade opacity block (`@group(1)`); `drawConstellations` writes it each draw. */
    fade: UniformBufferSpec;
    /** The unit quad every line segment stretches into: 4 corners and the triangle indices. */
    quad: MeshBuffersSpec<'positions'>;

    /** Line-segment instances; replaced when a constellation artifact commits, rewritten each draw with camera-relative positions. */
    instances: ResizableBufferSpec;
  }
>;
