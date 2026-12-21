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
import { scratchColumns } from '../../../../src/services/gpu/resources/scratchColumns';
import {
  OUTLINE_CORNER_COLUMNS,
  OUTLINE_EDGE_COLUMNS,
} from './data/outlineOverlayLayout.constants';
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
        edges: vertexBuffer({ resizable: true }),
        edgeColumns: scratchColumns(OUTLINE_EDGE_COLUMNS),
        corners: vertexBuffer({ resizable: true }),
        cornerColumns: scratchColumns(OUTLINE_CORNER_COLUMNS),
      },
    }),
  );
}
