import type { EyeMeshPart } from '../../../../../@types/eye/EyeMeshPart';

/** The OCT patch as one two-sided mesh (`buildRetinaLayersMesh`): its six boundary surfaces, the
 *  choroid's floor under them and the side walls, and per vertex (band in front of the normal, band
 *  behind it, 1 on a wall else 0) as floats; band `EYE_RETINA_OCT_BANDS.length` is the vitreous or
 *  sclera outside the stack. `bmBelowWallMm` is how far Bruch's membrane lies under the smooth
 *  retina wall, where the scan volume's flat BM row sits (retinaLayers.wesl `scanUvw`). */
export type EyeRetinaLayersMesh = {
  readonly part: EyeMeshPart;
  readonly bands: Float32Array;
  readonly bmBelowWallMm: number;
};
