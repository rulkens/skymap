import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { BodyPickPointCallRecord } from './BodyPickPointCallRecord';

/** The body pick renderer's definition: a sphere pipeline and two point pipelines, a sphere slot buffer, and a buffer pair per point call. */
export type BodyPickDef = RendererDef<
  { sphere: RenderPipelineSpec; points: RenderPipelineSpec; glints: RenderPipelineSpec },
  {
    sphereMesh: MeshBuffersSpec;

    /** One 256-byte slot per sphere pick draw of a submit, written by `drawBodyPickSphere`. */
    sphereUniforms: UniformBufferSpec;
    /** One record per point-pick call of a submit, keyed by its slot and made by `bodyPickPointCall`; no call cap. */
    pointCalls: KeyedSpec<BodyPickPointCallRecord>;
    /** The point records are packed here before upload; see `scratchPool`. */
    staging: KeyedSpec<FloatScratchRecord>;
    /** The next free slot of the sphere buffer within the current submit, `[0]`; reset by `beginBodyPickSubmit`, never per pass (one submit records several passes). */
    sphereCursor: FloatScratchSpec;
    /** The next free point-call slot within the current submit, `[0]`. */
    pointCursor: FloatScratchSpec;
  }
>;
