/**
 * createOutlineOverlayRenderer — the draw-mode ring over the scene (shaders/outlineOverlay/): a
 * line list of its edges, then one instanced handle per corner. Depth-tested 'always' and never
 * writing depth, so it must draw after every scene pass.
 */
import type { OutlineOverlayRenderer } from '../../@types/OutlineOverlayRenderer';
import type { OutlineStage } from '../../@types/OutlineStage';
import type { SceneTargetOptions } from '../../@types/SceneTargetOptions';
import { createRenderer } from '../../../../src/services/gpu/createRenderer';
import { rendererDef } from '../../../../src/services/gpu/rendererDef';
import { registry } from '../../../../src/services/gpu/resources/registry';
import { outlineOverlayPipeline } from './pipelines/outlineOverlayPipeline';

export function createOutlineOverlayRenderer(
  device: GPUDevice,
  opts: SceneTargetOptions,
): OutlineOverlayRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'scene-outline-overlay',
      specs: {
        edge: outlineOverlayPipeline('edge', opts),
        handle: outlineOverlayPipeline('handle', opts),
      },
      resources: { stages: registry<string, OutlineStage>('scene-outline-overlay-stages') },
    }),
  );
}
