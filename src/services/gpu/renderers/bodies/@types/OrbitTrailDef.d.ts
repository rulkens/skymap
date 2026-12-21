import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { GrowableBufferSpec } from '../../../../../@types/rendering/resources/GrowableBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** The orbit-trail renderer's definition: the ribbon, the occluder uniform, a growing instance buffer. */
export type OrbitTrailDef = RendererDef<
  { ribbon: RenderPipelineSpec },
  { occluders: UniformBufferSpec; instances: GrowableBufferSpec }
>;
