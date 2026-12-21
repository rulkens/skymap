/**
 * pickDebugOverlay — fullscreen pass that colour-maps the r32uint pick
 * texture onto the tone-mapped swap chain.
 *
 * ### Colouring: hue by source code
 *
 * The fragment derives every pixel's hue from its packed source code via
 * golden-angle spacing (`fract(sourceCode * 0.618034)`), so each pickable
 * source — galaxy catalog, structure ring, Gaia star, famous star, planet,
 * Earth — reads as its own stable, well-separated colour with no
 * hand-maintained palette to keep in step with the pick codes. A hash of the
 * 26-bit `localIdx` modulates brightness (HSV value) so adjacent instances
 * of the same source stay individually distinguishable. See
 * `shaders/pickDebugOverlay/fragment.wesl` for the full rationale.
 *
 * ### Why a dedicated factory
 *
 * Same shape as `additiveUpsample`: a single covering-triangle pipeline
 * that samples one texture and writes one RGBA target.  Each fullscreen
 * blit lives in its own factory under `services/gpu/passes/` so the
 * consumer threads exactly one descriptor through one call.  Bundling
 * them would force any caller to construct dependencies it doesn't use.
 *
 * ### Sampler-less
 *
 * The pick texture is `r32uint` — integer textures can't be sampled
 * via `textureSample` (that operation is float-only).  The fragment
 * uses `textureLoad` at exact integer texel coordinates, which doesn't
 * need a sampler binding.  Saves a bind-group slot and a sampler
 * allocation versus the additiveUpsample shape.
 */

import type { PickDebugOverlay } from '../../../@types/rendering/PickDebugOverlay';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { pipeline } from '../../../../packages/shared/src/services/gpu/pipelines/pipeline';
import { pipelineReady } from '../../../../packages/shared/src/services/gpu/pipelines/pipelineReady';
import { PICK_DEBUG_OVERLAY_LAYOUT, pickDebugOverlayPipeline } from './pickDebugOverlayPipelines';

export function createPickDebugOverlay(
  device: GPUDevice,
  swapChainFormat: GPUTextureFormat,
): PickDebugOverlay {
  const layout = bindGroupLayout(device, PICK_DEBUG_OVERLAY_LAYOUT);
  // One u32, the code `fragment.wesl` dims; 16 B is the smallest uniform block worth allocating.
  const dimCodeBuffer = device.createBuffer({
    label: 'pickDebugOverlay-dimCode',
    size: 16,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });

  const spec = pickDebugOverlayPipeline(swapChainFormat);

  return {
    draw(pass: GPURenderPassEncoder, pickView: GPUTextureView, dimCode: number): void {
      // A dev overlay outside the frame rows: no row declares it, so it waits out its own compile.
      if (!pipelineReady(device, spec)) return;
      device.queue.writeBuffer(dimCodeBuffer, 0, new Uint32Array([dimCode]));
      // Bind group rebuilt per draw — the pick texture view is recreated
      // whenever the canvas resizes (pickRenderer's ensureTextures()
      // tears down + reallocates), so caching across resize would bind
      // a destroyed view.  One alloc per frame is negligible against a
      // fullscreen blit.
      const bindGroup = device.createBindGroup({
        label: 'pickDebugOverlay-bg',
        layout,
        entries: [
          { binding: 0, resource: pickView },
          { binding: 1, resource: { buffer: dimCodeBuffer } },
        ],
      });
      pass.setPipeline(pipeline(device, spec));
      pass.setBindGroup(0, bindGroup);
      pass.draw(3, 1, 0, 0);
    },
    destroy(): void {
      dimCodeBuffer.destroy();
    },
  };
}
