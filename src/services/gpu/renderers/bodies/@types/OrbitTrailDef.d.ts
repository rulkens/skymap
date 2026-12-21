import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { OrbitTrailColumnSpecs } from './OrbitTrailColumnSpecs';

/** The orbit-trail renderer's definition: the ribbon, the occluder uniform, a growing instance buffer and the column scratches by capacity. */
export type OrbitTrailDef = RendererDef<
  { ribbon: RenderPipelineSpec },
  {
    /** Trail-occlusion block, written by `uploadTrailOcclusion` each draw. */
    occluders: UniformBufferSpec;
    /** Trail instance records; `drawOrbitTrails` grows and rewrites it each draw. */
    instances: ResizableBufferSpec;
    /** One column per instance field, by capacity in trails (`orbitTrailColumnsOf`): a batch past a capacity moves to the next, none is freed. */
    columns: KeyedSpec<OrbitTrailColumnSpecs, number>;
  }
>;
