import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { BodyPickSphereCallRecord } from './BodyPickSphereCallRecord';
import type { BodyPickPointCallRecord } from './BodyPickPointCallRecord';

/** The body pick renderer's definition: a sphere pipeline and two point pipelines, and the GPU bytes of each pick draw. */
export type BodyPickDef = RendererDef<
  { sphere: RenderPipelineSpec; points: RenderPipelineSpec; glints: RenderPipelineSpec },
  {
    /** The unit sphere a picked body is drawn as: positions and triangle indices. */
    sphereMesh: MeshBuffersSpec;

    /** One uniform slot per sphere pick draw, keyed by the draw's `callKey`; made by `drawBodyPickSphere`. */
    sphereCalls: KeyedSpec<BodyPickSphereCallRecord>;
    /** One record per point-pick draw, keyed by the draw's `callKey`; made by `bodyPickPointCall`. */
    pointCalls: KeyedSpec<BodyPickPointCallRecord>;
    /** The point records are packed here before upload; see `scratchPool`. */
    staging: KeyedSpec<FloatScratchRecord, number>;
  }
>;
