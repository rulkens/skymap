import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { DynamicBufferSpec } from '../../../../@types/rendering/resources/DynamicBufferSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { StellarStreamsRibbonPickScratch } from './StellarStreamsRibbonPickScratch';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The ribbon pick's definition: one r32uint pipeline, its uniform block and scratch, and the segment buffer a committed meta sizes. */
export type StellarStreamsRibbonPickDef = RendererDef<
  { ribbons: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: ScratchSpec<StellarStreamsRibbonPickScratch>;
    segments: DynamicBufferSpec;
  }
>;
