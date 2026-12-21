import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { ColumnsSpec } from '../../../../@types/rendering/resources/ColumnsSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { MARKER_COLUMNS } from '../data/structureMarkerColumns.constants';
import type { StructureMarkerSourceSpecs } from './StructureMarkerSourceSpecs';

/**
 * The markers' definition: halo, ring and ring-pick pipelines over one instance buffer. The
 * pick gets its own camera (the draw's holds the last visual frame's pose), and the fade is a
 * zeroed stand-in for the group the pipeline layout reserves.
 */
export type StructureMarkersDef = RendererDef<
  { halo: RenderPipelineSpec; ring: RenderPipelineSpec; ringPick: RenderPipelineSpec },
  {
    camera: UniformBufferSpec;

    /** The pick's own camera block, so it never reads the draw's last visual pose. */
    pickCamera: UniformBufferSpec;

    /** Zeroed stand-in for the fade group the pipeline layout reserves; never written. */
    fade: UniformBufferSpec;

    /** Marker instances; `drawStructureMarkers` grows and rewrites it each draw. */
    instances: ResizableBufferSpec;

    /** The markers as one column per vertex field, packed here before the `instances` upload; see `scratchColumns`. */
    columns: ColumnsSpec<typeof MARKER_COLUMNS>;
  } & StructureMarkerSourceSpecs
>;
