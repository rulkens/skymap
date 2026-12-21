/**
 * pickDebugOverlayRenderer — a covering triangle that colour-maps the r32uint pick texture
 * onto the tone-mapped swap chain. Hue comes from the packed source code by golden-angle
 * spacing, so no palette tracks the pick codes (`shaders/pickDebugOverlay/fragment.wesl`).
 * Sampler-less: an integer texture is read with `textureLoad`.
 */

import type { PickDebugOverlayRenderer } from '../../../../../@types/rendering/PickDebugOverlayRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { pickDebugOverlayPipeline } from './pipelines/pickDebugOverlayPipeline';

export function createPickDebugOverlayRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): PickDebugOverlayRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'pickDebugOverlay',
      pipelines: { overlay: pickDebugOverlayPipeline(opts) },
      // 16 B is the smallest uniform block worth allocating.
      resources: { dimCode: uniformBuffer('pickDebugOverlay-dimCode', 16) },
    }),
  );
}
