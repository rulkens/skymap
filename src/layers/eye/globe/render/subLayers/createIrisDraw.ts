import vertexIrisCode from '../../../../../services/gpu/shaders/eye/vertexIris.wesl?static';
import type { EyeSubLayerContext } from '../../@types/subLayers/EyeSubLayerContext';
import type { EyeSubLayerDraw } from '../../@types/subLayers/EyeSubLayerDraw';
import { EYE_IRIS_BACK_MATERIAL } from '../../data/eyeGlbNodes.constants';
import { EYE_PLAIN_LOOKS } from '../../data/eyePlainLooks.constants';
import { plainSurfaceDraw } from '../../utils/plainSurfaceDraw';

/** The iris mesh, for views from behind or through a cut. From outside the cornea's fragment traces
 * the iris and its depth hides this mesh, so the look there is untouched. Its vertex stage moves
 * the rest-pupil mesh onto the traced iris for the view's pupil (vertexIris.wesl). */
export function createIrisDraw(context: EyeSubLayerContext): EyeSubLayerDraw {
  const surfaces = context.geometry.surfaces.iris;
  const isBack = (surface: (typeof surfaces)[number]) =>
    surface.material === EYE_IRIS_BACK_MATERIAL;
  return plainSurfaceDraw(
    context,
    [
      {
        label: 'eye-iris-front',
        surfaces: surfaces.filter((surface) => !isBack(surface)),
        look: EYE_PLAIN_LOOKS.irisFront,
      },
      {
        label: 'eye-iris-back',
        surfaces: surfaces.filter(isBack),
        look: EYE_PLAIN_LOOKS.irisBack,
      },
    ],
    vertexIrisCode,
  );
}
