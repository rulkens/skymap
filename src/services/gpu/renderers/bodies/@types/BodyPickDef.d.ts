import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { BodyPickPointCall } from './BodyPickPointCall';
import type { BodyPickStaging } from './BodyPickStaging';

/** The body pick renderer's definition: a sphere pipeline and two point pipelines, a sphere slot buffer, and a buffer pair per point call. */
export type BodyPickDef = RendererDef<
  { sphere: RenderPipelineSpec; points: RenderPipelineSpec; glints: RenderPipelineSpec },
  {
    sphereMesh: MeshBuffersSpec;
    sphereUniforms: UniformBufferSpec;
    /** One entry per point-pick call of a submit, grown by `bodyPickPointCall`; no call cap. */
    pointCalls: RegistrySpec<number, BodyPickPointCall>;
    staging: ScratchSpec<BodyPickStaging>;
  }
>;
