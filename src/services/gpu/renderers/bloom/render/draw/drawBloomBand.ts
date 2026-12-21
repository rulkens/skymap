import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomFilmDef } from '../../../../../../@types/rendering/BloomFilmDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import FOLD from '../../../../shaders/bloom/foldFragment.wesl?static';
import UPSAMPLE from '../../../../shaders/bloom/upsampleFragment.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_FILM_SLOTS } from '../../data/bloomFilmUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** Band-pass seed for the streak: the fine level minus the upsampled coarse level. */
export const drawBloomBand: DrawFn<
  BloomFilmDef,
  [fineView: GPUTextureView, coarseView: GPUTextureView, coarseTexelSize: Vec2]
> = (pass, film, fineView, coarseView, coarseTexelSize) => {
  writeUniforms(FOLD.structs.FoldUniforms.uniform, BLOOM_UNIFORM_SCRATCH, { strength: 1 });
  drawBloomBlit(pass, film, film.pipelines.copy, BLOOM_FILM_SLOTS.bandCopy, fineView);
  writeUniforms(UPSAMPLE.structs.UpsampleUniforms.uniform, BLOOM_UNIFORM_SCRATCH, {
    texel: coarseTexelSize,
  });
  drawBloomBlit(pass, film, film.pipelines.band, BLOOM_FILM_SLOTS.bandTexel, coarseView);
};
