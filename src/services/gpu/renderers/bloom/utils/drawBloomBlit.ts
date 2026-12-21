import type { StructLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { BloomBlitTarget } from '../../../../../@types/rendering/BloomBlitTarget';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { drawFullscreen } from '../../../resources/drawFullscreen';
import { BLOOM_SLOT_BYTES } from '../data/bloomSlotBytes';
import { BLOOM_LAYOUT } from '../render/layouts/bloomLayout';

/**
 * One bloom draw: write `values` (as `layout`) to this draw's slot, bind it with `srcView`, and
 * blit through `pipeline`. The bind group is rebuilt per draw: the source view is a
 * `renderTargets` row recreated on resize, so a cached one would bind a destroyed view.
 */
export function drawBloomBlit<V>(
  pass: GPURenderPassEncoder,
  bloom: BloomBlitTarget,
  pipeline: GPURenderPipeline,
  slot: number,
  srcView: GPUTextureView,
  layout: StructLayout<V>,
  values: V,
): void {
  const { device, resources } = bloom;
  const offset = slot * BLOOM_SLOT_BYTES;
  writeUniformBuffer(device, resources.uniforms, layout, values, offset);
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
