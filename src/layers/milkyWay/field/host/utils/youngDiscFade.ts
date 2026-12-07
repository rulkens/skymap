import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

import { smoothstep } from '../../../../../utils/math/smoothstep';

/**
 * 0 = not drawn, 1 = full. `eye` in the galaxy frame (disc plane = XZ, pole +Y).
 * Near the disc the app shows its own stars, so the young tier fades with the
 * eye's distance to the disc as a flat slab; `band` is in fractions of
 * `outerRadius`. `full` under `gone` is a hard step at `gone`, not an inverted fade.
 */
export function youngDiscFade(
  eye: Readonly<Vec3>,
  outerRadius: number,
  band: { readonly gone: number; readonly full: number },
): number {
  const beyondRim = Math.max(0, Math.hypot(eye[0], eye[2]) - outerRadius);
  const distance = Math.hypot(beyondRim, eye[1]);
  return smoothstep(band.gone, Math.max(band.gone, band.full), distance / outerRadius);
}
