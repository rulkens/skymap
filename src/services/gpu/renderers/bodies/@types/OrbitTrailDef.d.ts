import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** The orbit-trail renderer's definition: the ribbon, the occluder uniform, a growing instance buffer. */
export type OrbitTrailDef = RendererDef<
  { ribbon: RenderPipelineSpec },
  {
    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw. */
    occluders: UniformBufferSpec;
    /** Trail instance records; `drawOrbitTrails` grows and rewrites it each draw. */
    instances: ResizableBufferSpec;
  }
>;
