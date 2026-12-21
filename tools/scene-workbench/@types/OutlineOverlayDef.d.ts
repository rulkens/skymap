import type { RenderPipelineSpec } from '../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../src/@types/rendering/RendererDef';
import type { BufferSlotSpec } from '../../../src/@types/rendering/resources/BufferSlotSpec';
import type { FloatScratchRecord } from '../../../src/@types/rendering/resources/FloatScratchRecord';
import type { KeyedSpec } from '../../../src/@types/rendering/resources/KeyedSpec';

/** The draw-mode ring: an edge line list and one instanced handle per corner, each a grown vertex buffer and the CPU image written into it. */
export type OutlineOverlayDef = RendererDef<
  { edge: RenderPipelineSpec; handle: RenderPipelineSpec },
  {
    edges: BufferSlotSpec;
    edgeFloats: KeyedSpec<FloatScratchRecord>;
    corners: BufferSlotSpec;
    cornerFloats: KeyedSpec<FloatScratchRecord>;
  }
>;
