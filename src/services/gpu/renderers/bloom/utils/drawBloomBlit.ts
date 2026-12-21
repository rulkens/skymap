import type { BloomBlitTarget } from '../../../../../@types/rendering/BloomBlitTarget';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { drawFullscreen } from '../../../resources/drawFullscreen';
import { BLOOM_SLOT_BYTES } from '../data/bloomSlotBytes';
import { BLOOM_UNIFORM_SCRATCH } from '../data/bloomUniformScratch';
import { BLOOM_LAYOUT } from '../render/layouts/bloomLayout';

/**
 * One bloom draw: copy the filled scratch to this draw's slot, bind it with `srcView`, and
 * blit through `pipeline`. The bind group is rebuilt per draw: the source view is a
 * `renderTargets` row recreated on resize, so a cached one would bind a destroyed view.
 */
export function drawBloomBlit(
  pass: GPURenderPassEncoder,
  bloom: BloomBlitTarget,
  pipeline: GPURenderPipeline,
  slot: number,
  srcView: GPUTextureView,
): void {
  const { device, resources } = bloom;
  const offset = slot * BLOOM_SLOT_BYTES;
  device.queue.writeBuffer(resources.uniforms, offset, BLOOM_UNIFORM_SCRATCH);
  const bindGroup = device.createBindGroup({
    label: 'bloom-bg',
    layout: bindGroupLayout(device, BLOOM_LAYOUT),
    entries: [
      { binding: 0, resource: resources.sampler },
      { binding: 1, resource: srcView },
      { binding: 2, resource: { buffer: resources.uniforms, offset, size: BLOOM_SLOT_BYTES } },
    ],
  });
  drawFullscreen(pass, pipeline, bindGroup);
}
