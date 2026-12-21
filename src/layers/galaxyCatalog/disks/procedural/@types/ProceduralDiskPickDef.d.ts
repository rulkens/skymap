import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { ColumnsSpec } from '../../../../../@types/rendering/resources/ColumnsSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { PROCEDURAL_DISK_COLUMNS } from '../data/proceduralDiskColumns.constants';

/** The procedural-disk pick: its own uniforms and instance copy, so it never depends on what the visual draw last uploaded. */
export type ProceduralDiskPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** The pick's own copy of the disk records; `uploadProceduralInstances` rewrites it each pick. */
    instances: ResizableBufferSpec;
    /** The instance records, one column per vertex field, packed here before upload; see `scratchColumns`. */
    columns: ColumnsSpec<typeof PROCEDURAL_DISK_COLUMNS>;
  }
>;
