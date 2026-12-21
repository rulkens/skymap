import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../../@types/rendering/resources/ResizableBufferSpec';
import type { FloatScratchRecord } from '../../../../../@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/** The procedural-disk pick: its own uniforms and instance copy, so it never depends on what the visual draw last uploaded. */
export type ProceduralDiskPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;

    /** The pick's own copy of the disk records; `uploadProceduralInstances` rewrites it each pick. */
    instances: ResizableBufferSpec;
    /** The instance records are packed here before upload; see `scratchPool`. */
    packed: KeyedSpec<FloatScratchRecord, number>;
  }
>;
