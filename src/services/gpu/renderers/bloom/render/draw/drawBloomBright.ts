import type { BloomDef } from '../../../../../../@types/rendering/BloomDef';
import type { BrightParams } from '../../../../../../@types/rendering/BrightParams';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import BRIGHT from '../../../../shaders/bloom/brightFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_SLOTS } from '../../data/bloomUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** The shader derives its knee from the threshold and ignores this lane. */
const BRIGHT_KNEE = 0.5;

/** hdr → bloom0: soft threshold plus firefly cap. */
export const drawBloomBright: DrawFn<BloomDef, [srcView: GPUTextureView, params: BrightParams]> = (
  pass,
  bloom,
  srcView,
  { threshold, cap, capFloor },
) => {
  writeUniforms(BRIGHT.structs.BrightUniforms.uniform, BLOOM_UNIFORM_SCRATCH, {
    threshold,
    knee: BRIGHT_KNEE,
    cap,
    capFloor,
  });
  drawBloomBlit(pass, bloom, bloom.pipelines.bright, BLOOM_SLOTS.bright, srcView);
};
