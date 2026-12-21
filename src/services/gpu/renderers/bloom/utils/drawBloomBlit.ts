import type { StructLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { BloomBlitTarget } from '../../../../../@types/rendering/BloomBlitTarget';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../resources/sizedBufferBinding';
import { drawFullscreen } from '../../../resources/drawFullscreen';
import { BLOOM_SLOT_BYTES } from '../data/bloomSlotBytes.constants';
import { BLOOM_LAYOUT } from '../render/layouts/bloomLayout';

/**
 * One bloom draw: write `values` (as `layout`) to this draw's slot, bind it with `srcView`, and
 * blit through `pipeline`.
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
  const group = bindGroup(device, BLOOM_LAYOUT, {
    srcSamp: resources.sampler,
    srcTex: srcView,
    uniforms: sizedBufferBinding(resources.uniforms, BLOOM_SLOT_BYTES, offset),
  });
  drawFullscreen(pass, pipeline, group);
}
