import type { EyePlainLook } from '../@types/subLayers/EyePlainLook';

/** Placeholder looks of the inner parts a cut opens to view, linear albedo. Each is a stand-in for a
 * real material. The retina's surface has its own (retinaFragment.wesl); its fundus orange here is
 * only the colour of its cut tissue (`EYE_TISSUES`). */
export const EYE_PLAIN_LOOKS = {
  retina: { albedo: [0.55, 0.12, 0.04], gloss: 0 },
  ciliary: { albedo: [0.09, 0.045, 0.025], gloss: 0 },
  irisFront: { albedo: [0.155, 0.205, 0.26], gloss: 0 },
  irisBack: { albedo: [0.03, 0.018, 0.012], gloss: 0 },
  // A dielectric's head-on reflectance, about 4%: a soft sheen, the lens is drawn opaque.
  lens: { albedo: [0.75, 0.68, 0.42], gloss: 0.04 },
} as const satisfies Record<string, EyePlainLook>;
