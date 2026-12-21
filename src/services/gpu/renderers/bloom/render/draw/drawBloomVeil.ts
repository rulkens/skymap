import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { BloomFilmDef } from '../../../../../../@types/rendering/BloomFilmDef';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import VEIL from '../../../../shaders/bloom/veilFragment.wesl?static';
import { VEIL_SIGMA_TEXELS } from '../../../../../../data/bloomConstants';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { BLOOM_UNIFORM_SCRATCH } from '../../data/bloomUniformScratch';
import { BLOOM_FILM_SLOTS } from '../../data/bloomFilmUniformSlots';
import { drawBloomBlit } from '../../utils/drawBloomBlit';

/** One axis of the veiling-glare Gaussian, overwriting the target. */
export const drawBloomVeil: DrawFn<
  BloomFilmDef,
  [srcView: GPUTextureView, axis: 'x' | 'y', srcTexelSize: Vec2]
> = (pass, film, srcView, axis, srcTexelSize) => {
  writeUniforms(VEIL.structs.VeilUniforms.uniform, BLOOM_UNIFORM_SCRATCH, {
    axisStep: axis === 'x' ? [srcTexelSize[0], 0] : [0, srcTexelSize[1]],
    sigmaTexels: VEIL_SIGMA_TEXELS,
  });
  const slot = axis === 'x' ? BLOOM_FILM_SLOTS.veilX : BLOOM_FILM_SLOTS.veilY;
  drawBloomBlit(pass, film, film.pipelines.veil, slot, srcView);
};
