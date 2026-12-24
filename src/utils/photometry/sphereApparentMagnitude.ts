import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { RENDER_ORIGIN_MPC } from '../../data/renderOrigin';
import { SCALE_UNITS } from '../../data/scaleUnits';
import { SUN_APPARENT_G_MAG_AT_1AU } from '../../data/rendering/sunApparentMagnitude.constants';
import { lambertSpherePhase } from './lambertSpherePhase';

/**
 * sphereApparentMagnitude — how bright a sunlit sphere looks from the camera: the Sun's
 * magnitude at 1 AU, dimmed by albedo × phase × (R/Δ)² × (1 AU/r)². No eclipse, ring or
 * opposition surge. At new phase it is fainter than anything drawn.
 */
export function sphereApparentMagnitude(input: {
  geometricAlbedo: number;
  radiusM: number;
  positionMpc: Readonly<Vec3>;
  camPosMpc: Readonly<Vec3>;
}): number {
  const { geometricAlbedo, radiusM, positionMpc, camPosMpc } = input;
  const sx = RENDER_ORIGIN_MPC[0] - positionMpc[0];
  const sy = RENDER_ORIGIN_MPC[1] - positionMpc[1];
  const sz = RENDER_ORIGIN_MPC[2] - positionMpc[2];
  const cx = camPosMpc[0] - positionMpc[0];
  const cy = camPosMpc[1] - positionMpc[1];
  const cz = camPosMpc[2] - positionMpc[2];
  const sunMpc = Math.hypot(sx, sy, sz);
  const camMpc = Math.hypot(cx, cy, cz);
  const phase = lambertSpherePhase((sx * cx + sy * cy + sz * cz) / (sunMpc * camMpc));
  const discRatio = (radiusM * SCALE_UNITS.M_TO_MPC) / camMpc;
  const sunRatio = SCALE_UNITS.AU_TO_MPC / sunMpc;
  const share = geometricAlbedo * phase * discRatio ** 2 * sunRatio ** 2;
  return SUN_APPARENT_G_MAG_AT_1AU - 2.5 * Math.log10(share);
}
