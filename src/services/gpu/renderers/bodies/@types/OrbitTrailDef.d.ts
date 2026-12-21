import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { StorageBufferSpec } from '../../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { OrbitTrailColumns } from './OrbitTrailColumns';

/** The orbit-trail renderer's definition: the ribbon, the occluder uniform, a fixed instance buffer and one column scratch per instance field. */
export type OrbitTrailDef = RendererDef<
  { ribbon: RenderPipelineSpec },
  {
    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw. */
    occluders: UniformBufferSpec;
    /** Trail instance records, `MAX_ORBIT_TRAILS` of them; `drawOrbitTrails` rewrites it each draw. */
    instances: StorageBufferSpec;
  } & { readonly [K in keyof OrbitTrailColumns]: FloatScratchSpec }
>;
