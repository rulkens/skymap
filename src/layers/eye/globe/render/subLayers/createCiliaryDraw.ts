import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_PLAIN_LOOKS } from '../../data/eyePlainLooks.constants';
import { plainSurfaceDraw } from '../../utils/plainSurfaceDraw';

/** The ciliary body, the dark ring behind the iris root, in plain brown. */
export function createCiliaryDraw(context: EyeSubLayerContext): EyeSubLayerDraw {
  return plainSurfaceDraw(context, [
    {
      label: 'eye-ciliary',
      surfaces: context.geometry.surfaces.ciliary,
      look: EYE_PLAIN_LOOKS.ciliary,
    },
  ]);
}
