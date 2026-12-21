import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { Ready } from '../../../../../../@types/rendering/Ready';
import DOWNSAMPLE from '../../../../shaders/bloom/downsampleFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** `bloom[level-1]` → `bloom[level]` (1..4), overwriting; `karis` on level 1 only. */
export function drawBloomDownsample(
  pass: GPURenderPassEncoder,
  bloom: Ready<BloomDef>,
  srcView: GPUTextureView,
  level: number,
  srcTexelSize: Vec2,
  karis: boolean,
): void {
  writeUniforms(DOWNSAMPLE.structs.DownsampleUniforms.uniform, BLOOM_UNIFORM_SCRATCH, {
    texel: srcTexelSize,
    karis: karis ? 1 : 0,
  });
  drawBloomBlit(pass, bloom, bloom.pipelines.downsample, BLOOM_SLOTS.downsample + level, srcView);
}
