import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { ColumnsSpec } from '../../../../../@types/rendering/resources/ColumnsSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { PROCEDURAL_DISK_COLUMNS } from '../data/proceduralDiskColumns.constants';

/**
 * The procedural galaxy disks. Instances live in the `instances` slot, grown on demand:
 * the count tracks every galaxy in the 8 px+ band, which has no atlas cap to preallocate against.
 */
export type ProceduralDiskDef = RendererDef<
  { disk: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** Disk instance records; `uploadProceduralInstances` grows it and rewrites it each draw. */
    instances: ResizableBufferSpec;
    /** The instance records, one column per vertex field, packed here before upload; see `scratchColumns`. */
    columns: ColumnsSpec<typeof PROCEDURAL_DISK_COLUMNS>;
  }
>;
