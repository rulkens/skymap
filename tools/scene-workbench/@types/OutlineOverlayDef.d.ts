import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { FloatScratchSpec } from '../../../src/@types/rendering/resources/FloatScratchSpec';
import type { VertexBufferSpec } from '../../../src/@types/rendering/resources/VertexBufferSpec';

/** The draw-mode ring: an edge line list and one instanced handle per corner, each a fixed vertex buffer packed from named columns. */
export type OutlineOverlayDef = RendererDef<
  { edge: RenderPipelineSpec; handle: RenderPipelineSpec },
  {
    /** Edge line-list vertices, two per edge. */
    edges: VertexBufferSpec;

    /** Edge column: the position of each edge end. */
    edgePosition: FloatScratchSpec;

    /** One instance per outline corner. */
    corners: VertexBufferSpec;

    /** Corner column: each corner's position. */
    cornerPosition: FloatScratchSpec;

    /** Corner column: each handle's width in device px. */
    handlePx: FloatScratchSpec;
  }
>;
