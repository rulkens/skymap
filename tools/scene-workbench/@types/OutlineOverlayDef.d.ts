import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../src/@types/rendering/resources/ResizableBufferSpec';
import type { FloatScratchRecord } from '../../../src/@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../src/@types/rendering/resources/KeyedSpec';

/** The draw-mode ring: an edge line list and one instanced handle per corner, each a grown vertex buffer and the CPU image written into it. */
export type OutlineOverlayDef = RendererDef<
  { edge: RenderPipelineSpec; handle: RenderPipelineSpec },
  {
    /** Edge line-list vertices; replaced as the outline changes. */
    edges: ResizableBufferSpec;

    /** Packing pool for `edges`, by capacity. */
    edgeFloats: KeyedSpec<FloatScratchRecord, number>;

    /** One instance per outline corner; replaced as the outline changes. */
    corners: ResizableBufferSpec;

    /** Packing pool for `corners`, by capacity. */
    cornerFloats: KeyedSpec<FloatScratchRecord, number>;
  }
>;
