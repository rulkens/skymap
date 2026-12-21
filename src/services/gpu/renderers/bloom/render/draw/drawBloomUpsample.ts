import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import UPSAMPLE from '../../../../shaders/bloom/upsampleFragment.wesl?static';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots.constants';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** `bloom[level+1]` → `bloom[level]` (3..0), added onto what the downsample wrote. */
export const drawBloomUpsample: DrawFn<
  BloomDef,
  [srcView: GPUTextureView, level: number, srcTexelSize: Vec2]
> = (pass, bloom, srcView, level, srcTexelSize) => {
  drawBloomBlit(
    pass,
    bloom,
    bloom.pipelines.upsample,
    BLOOM_SLOTS.upsample + level,
    srcView,
    UPSAMPLE.structs.UpsampleUniforms.uniform,
    { texel: srcTexelSize },
  );
};
