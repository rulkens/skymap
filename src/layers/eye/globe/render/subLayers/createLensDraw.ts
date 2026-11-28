import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_PLAIN_LOOKS } from '../../data/eyePlainLooks.constants';
import { plainSurfaceDraw } from '../../utils/plainSurfaceDraw';

/** The lens, drawn opaque pale yellow with a soft sheen: no blending, no refraction. From outside
 * the cornea's fragment traces the lens front through the pupil and its depth hides this mesh. */
export function createLensDraw(context: EyeSubLayerContext): EyeSubLayerDraw {
  return plainSurfaceDraw(context, [
    { label: 'eye-lens', surfaces: context.geometry.surfaces.lens, look: EYE_PLAIN_LOOKS.lens },
  ]);
}
