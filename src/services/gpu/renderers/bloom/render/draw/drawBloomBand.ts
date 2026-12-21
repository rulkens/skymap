import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomFilmDef } from '../../../../../../@types/rendering/BloomFilmDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import FOLD from '../../../../shaders/bloom/foldFragment.wesl?static';
import UPSAMPLE from '../../../../shaders/bloom/upsampleFragment.wesl?static';
import { BLOOM_FILM_SLOTS } from '../../data/bloomFilmUniformSlots.constants';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** Band-pass seed for the streak: the fine level minus the upsampled coarse level. */
export const drawBloomBand: DrawFn<
  BloomFilmDef,
  [fineView: GPUTextureView, coarseView: GPUTextureView, coarseTexelSize: Vec2]
> = (pass, film, fineView, coarseView, coarseTexelSize) => {
  drawBloomBlit(
    pass,
    film,
    film.pipelines.copy,
    BLOOM_FILM_SLOTS.bandCopy,
    fineView,
    FOLD.structs.FoldUniforms.uniform,
    { strength: 1 },
  );
  drawBloomBlit(
    pass,
    film,
    film.pipelines.band,
    BLOOM_FILM_SLOTS.bandTexel,
    coarseView,
    UPSAMPLE.structs.UpsampleUniforms.uniform,
    { texel: coarseTexelSize },
  );
};
