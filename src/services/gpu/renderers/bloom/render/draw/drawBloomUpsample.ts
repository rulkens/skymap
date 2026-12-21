import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import UPSAMPLE from '../../../../shaders/bloom/upsampleFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** `bloom[level+1]` → `bloom[level]` (3..0), added onto what the downsample wrote. */
export const drawBloomUpsample: DrawFn<
  BloomDef,
  [srcView: GPUTextureView, level: number, srcTexelSize: Vec2]
> = (pass, bloom, srcView, level, srcTexelSize) => {
  writeUniforms(UPSAMPLE.structs.UpsampleUniforms.uniform, BLOOM_UNIFORM_SCRATCH, {
    texel: srcTexelSize,
  });
  drawBloomBlit(pass, bloom, bloom.pipelines.upsample, BLOOM_SLOTS.upsample + level, srcView);
};
