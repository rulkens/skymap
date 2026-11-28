import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_PLAIN_LOOKS } from '../../data/eyePlainLooks.constants';
import { plainSurfaceDraw } from '../../utils/plainSurfaceDraw';

/** The retina, the bowl a cut opens to view, in a plain fundus orange. Its textured material plugs
 * in here: a fragment of its own over these surfaces, whose `uvs` the parser already keeps. */
export function createRetinaDraw(context: EyeSubLayerContext): EyeSubLayerDraw {
  return plainSurfaceDraw(context, [
    {
      label: 'eye-retina',
      surfaces: context.geometry.surfaces.retina,
      look: EYE_PLAIN_LOOKS.retina,
    },
  ]);
}
