/**
 * createBubblePresentPipeline — the bubble-view overlay: one instanced
 * camera-facing quad per SF-event placement, no storage buffer.
 * bubblePresent/vertex.wesl reads its per-instance center/radius/kind straight
 * off the vertex buffer the HOST packs, and `u` (fieldUbo) only for the camera
 * basis + its own crossfade weight — so this bind group needs just binding 0,
 * built once (fieldUbo's OBJECT never changes, only its content, rewritten
 * every `encode`).
 */

import { renderPipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { BUBBLE_PRESENT_LAYOUT, bubblePresentPipeline } from './bubblePresentPipelines';

export async function createBubblePresentPipeline(deps: {
  readonly device: GPUDevice;
  readonly hdrFormat: GPUTextureFormat;
  readonly fieldUbo: GPUBuffer;
}): Promise<{ readonly pipeline: GPURenderPipeline; readonly bindGroup: GPUBindGroup }> {
  const { device, hdrFormat, fieldUbo } = deps;

  const pipeline = await renderPipeline(device, bubblePresentPipeline(hdrFormat));

  return {
    pipeline,
    bindGroup: device.createBindGroup({
      label: 'galaxy:bubblePresentBG',
      layout: bindGroupLayout(device, BUBBLE_PRESENT_LAYOUT),
      entries: [{ binding: 0, resource: { buffer: fieldUbo } }],
    }),
  };
}
