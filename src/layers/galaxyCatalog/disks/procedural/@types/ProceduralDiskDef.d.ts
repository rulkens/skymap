import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../../../@types/rendering/resources/BufferSlotSpec';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { FloatScratchSpec } from '../../../../../@types/rendering/resources/FloatScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The procedural galaxy disks. Instances live in the `instances` slot, grown on demand:
 * the count tracks every galaxy in the 8 px+ band, which has no atlas cap to preallocate against.
 */
export type ProceduralDiskDef = RendererDef<
  { disk: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: FloatScratchSpec;
    instances: BufferSlotSpec;
    /** The instance records are packed here before upload; see `scratchPool`. */
    packed: KeyedSpec<FloatScratchRecord>;
  }
>;
