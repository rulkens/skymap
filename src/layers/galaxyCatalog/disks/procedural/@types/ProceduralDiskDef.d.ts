import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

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
    /** The instance records are packed here before upload; see `scratchPool`. */
    packed: KeyedSpec<FloatScratchRecord, number>;
  }
>;
