import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { ColumnsSpec } from '../../../src/@types/rendering/resources/ColumnsSpec';
import type { ResizableBufferSpec } from '../../../src/@types/rendering/resources/ResizableBufferSpec';
import type {
  OUTLINE_CORNER_COLUMNS,
  OUTLINE_EDGE_COLUMNS,
} from '../src/render/data/outlineOverlayLayout.constants';

/** The draw-mode ring: an edge line list and one instanced handle per corner, each a grown vertex buffer packed from named columns. */
export type OutlineOverlayDef = RendererDef<
  { edge: RenderPipelineSpec; handle: RenderPipelineSpec },
  {
    /** Edge line-list vertices, two per edge; grown to the outline. */
    edges: ResizableBufferSpec;

    /** The edge ends as columns, packed here before the `edges` upload. */
    edgeColumns: ColumnsSpec<typeof OUTLINE_EDGE_COLUMNS>;

    /** One instance per outline corner; grown to the outline. */
    corners: ResizableBufferSpec;

    /** The corners as columns, packed here before the `corners` upload. */
    cornerColumns: ColumnsSpec<typeof OUTLINE_CORNER_COLUMNS>;
  }
>;
