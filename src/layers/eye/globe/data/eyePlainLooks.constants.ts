import type { EyePlainLook } from '../@types/subLayers/EyePlainLook';

/** The colour of each inner part's cut tissue (`EYE_TISSUES`), linear albedo; the parts' surfaces
 * have their own materials (retinaFragment, ciliaryFragment, irisFragment, lensFragment.wesl). The
 * iris's is its map's mean over the stroma (iris-polar-relief.png), so its cut meets its front. */
export const EYE_PLAIN_LOOKS = {
  retina: { albedo: [0.55, 0.12, 0.04] },
  ciliary: { albedo: [0.09, 0.045, 0.025] },
  irisFront: { albedo: [0.16, 0.16, 0.17] },
  lens: { albedo: [0.75, 0.68, 0.42] },
} as const satisfies Record<string, EyePlainLook>;
