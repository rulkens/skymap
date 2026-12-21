import type { BloomFilmDef } from '../../../../../../@types/rendering/BloomFilmDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { StreakTaps } from '../../../../../../@types/rendering/StreakTaps';
import STREAK from '../../../../shaders/bloom/streakFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_FILM_SLOTS } from '../../data/bloomFilmUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** One anamorphic streak iteration: a horizontal smear, overwriting the target. */
export const drawBloomStreak: DrawFn<
  BloomFilmDef,
  [srcView: GPUTextureView, iteration: 0 | 1 | 2, taps: StreakTaps]
> = (pass, film, srcView, iteration, taps) => {
  writeUniforms(STREAK.structs.StreakUniforms.uniform, BLOOM_UNIFORM_SCRATCH, taps);
  drawBloomBlit(pass, film, film.pipelines.streak, BLOOM_FILM_SLOTS.streak + iteration, srcView);
};
