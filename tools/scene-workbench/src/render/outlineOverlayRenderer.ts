/**
 * createOutlineOverlayRenderer — the draw-mode ring over the scene (shaders/outlineOverlay/): a
 * line list of its edges, then one instanced handle per corner. Depth-tested 'always' and never
 * writing depth, so it must draw after every scene pass.
 */
import { vertexBuffer } from '../../../../src/services/gpu/resources/vertexBuffer';
import type { OutlineOverlayRenderer } from '../../@types/OutlineOverlayRenderer';
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { scratch } from '../../../../src/services/gpu/resources/scratch';
import { MAX_OUTLINE_CORNERS } from './data/outlineOverlayLayout.constants';
import { OUTLINE_EDGE_VERTEX_LAYOUT } from './layouts/outlineEdgeVertexLayout';
import { OUTLINE_HANDLE_VERTEX_LAYOUT } from './layouts/outlineHandleVertexLayout';
import { outlineOverlayPipeline } from './pipelines/outlineOverlayPipeline';

export function createOutlineOverlayRenderer(
  device: GPUDevice,
  opts: SceneTargetOptions,
): OutlineOverlayRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'sceneOutlineOverlay',
      pipelines: {
        edge: outlineOverlayPipeline('edge', opts),
        handle: outlineOverlayPipeline('handle', opts),
      },
      resources: {
        edges: vertexBuffer(2 * MAX_OUTLINE_CORNERS * OUTLINE_EDGE_VERTEX_LAYOUT[0].arrayStride),
        edgePosition: scratch({ floats: 2 * MAX_OUTLINE_CORNERS * 3 }),
        corners: vertexBuffer(MAX_OUTLINE_CORNERS * OUTLINE_HANDLE_VERTEX_LAYOUT[0].arrayStride),
        cornerPosition: scratch({ floats: MAX_OUTLINE_CORNERS * 3 }),
        handlePx: scratch({ floats: MAX_OUTLINE_CORNERS }),
      },
    }),
  );
}
