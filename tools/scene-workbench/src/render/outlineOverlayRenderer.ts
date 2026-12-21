/**
 * createOutlineOverlayRenderer — the draw-mode ring over the scene (shaders/outlineOverlay/): a
 * line list of its edges, then one instanced handle per corner. Depth-tested 'always' and never
 * writing depth, so it must draw after every scene pass.
 */
import type { OutlineOverlayRenderer } from '../../@types/OutlineOverlayRenderer';
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { bufferSlot } from '../../../../src/services/gpu/resources/bufferSlot';
import { scratchPool } from '../../../../src/services/gpu/resources/scratchPool';
import { outlineOverlayPipeline } from './pipelines/outlineOverlayPipeline';

export function createOutlineOverlayRenderer(
  device: GPUDevice,
  opts: SceneTargetOptions,
): OutlineOverlayRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'scene-outline-overlay',
      pipelines: {
        edge: outlineOverlayPipeline('edge', opts),
        handle: outlineOverlayPipeline('handle', opts),
      },
      resources: {
        edges: bufferSlot('scene-outline-overlay-edges', GPUBufferUsage.VERTEX),
        edgeFloats: scratchPool('scene-outline-overlay-edge-floats'),
        corners: bufferSlot('scene-outline-overlay-corners', GPUBufferUsage.VERTEX),
        cornerFloats: scratchPool('scene-outline-overlay-corner-floats'),
      },
    }),
  );
}
