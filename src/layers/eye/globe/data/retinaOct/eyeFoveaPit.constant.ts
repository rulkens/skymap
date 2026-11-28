import type { EyeRetinaWallFrame } from '../../@types/retinaOct/EyeRetinaWallFrame';
import { retinaWallFrame } from '../../utils/retinaOct/retinaWallFrame';

/** The fovea on the smooth wall and the wall's normal there toward the vitreous: the retina maps'
 *  pole (their registration puts the photo's fovea there), the OCT patch's centre and the goal a
 *  camera zooming into the retina looks down. The patch's ILM pit lies `bmBelowWallMm` minus the
 *  pit's thickness under it (`buildRetinaLayersMesh`), about 0.1 mm. */
export const EYE_FOVEA_PIT: EyeRetinaWallFrame = retinaWallFrame(0, 0);
