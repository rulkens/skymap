import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { DynamicBufferSpec } from '../../../../@types/rendering/resources/DynamicBufferSpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { StructureMarkerSourceSpecs } from './StructureMarkerSourceSpecs';
import type { StructureMarkerBatch } from './StructureMarkerBatch';

/**
 * The markers' definition: halo, ring and ring-pick pipelines over one instance buffer. The
 * pick gets its own camera (the draw's holds the last visual frame's pose), and the fade is a
 * zeroed stand-in for the group the pipeline layout reserves.
 */
export type StructureMarkersDef = RendererDef<
  { halo: RenderPipelineSpec; ring: RenderPipelineSpec; ringPick: RenderPipelineSpec },
  {
    camera: UniformBufferSpec;
    pickCamera: UniformBufferSpec;
    fade: UniformBufferSpec;
    instances: DynamicBufferSpec;
    batch: ScratchSpec<StructureMarkerBatch>;
  } & StructureMarkerSourceSpecs
>;
