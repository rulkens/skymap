/** fieldOverlayRenderer: the tool's diagnostic overlays, kept apart from the field so the app never compiles them. */
import { createRenderer } from '../../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../../services/gpu/rendererDef';
import type { FieldOverlayRenderer } from '../@types/FieldOverlayRenderer';
import { bubblePresentPipeline } from './pipelines/bubblePresentPipeline';
import { ismMapPresentPipeline } from './pipelines/ismMapPresentPipeline';
import { orientationPresentPipeline } from './pipelines/orientationPresentPipeline';

export function createFieldOverlayRenderer(
  device: GPUDevice,
  hdrFormat: GPUTextureFormat,
): FieldOverlayRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'fieldOverlay',
      pipelines: {
        ismMapPresent: ismMapPresentPipeline(hdrFormat),
        orientationPresent: orientationPresentPipeline(hdrFormat),
        bubblePresent: bubblePresentPipeline(hdrFormat),
      },
      resources: {},
    }),
  );
}
