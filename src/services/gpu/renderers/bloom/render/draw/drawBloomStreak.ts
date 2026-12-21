import type { BloomFilmDef } from '../../../../../../@types/rendering/BloomFilmDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { StreakTaps } from '../../../../../../@types/rendering/StreakTaps';
import STREAK from '../../../../shaders/bloom/streakFragment.wesl?static';
import { BLOOM_FILM_SLOTS } from '../../data/bloomFilmUniformSlots.constants';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** One anamorphic streak iteration: a horizontal smear, overwriting the target. */
export const drawBloomStreak: DrawFn<
  BloomFilmDef,
  [srcView: GPUTextureView, iteration: 0 | 1 | 2, taps: StreakTaps]
> = (pass, film, srcView, iteration, taps) => {
  drawBloomBlit(
    pass,
    film,
    film.pipelines.streak,
    BLOOM_FILM_SLOTS.streak + iteration,
    srcView,
    STREAK.structs.StreakUniforms.uniform,
    taps,
  );
};
