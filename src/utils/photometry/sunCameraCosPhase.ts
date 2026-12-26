import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { RENDER_ORIGIN_MPC } from '../../data/renderOrigin';

/** Cosine of the Sun-body-camera angle: 1 at full phase, -1 at new. */
export function sunCameraCosPhase(positionMpc: Readonly<Vec3>, camPosMpc: Readonly<Vec3>): number {
  const sx = RENDER_ORIGIN_MPC[0] - positionMpc[0];
  const sy = RENDER_ORIGIN_MPC[1] - positionMpc[1];
  const sz = RENDER_ORIGIN_MPC[2] - positionMpc[2];
  const cx = camPosMpc[0] - positionMpc[0];
  const cy = camPosMpc[1] - positionMpc[1];
  const cz = camPosMpc[2] - positionMpc[2];
  return (sx * cx + sy * cy + sz * cz) / (Math.hypot(sx, sy, sz) * Math.hypot(cx, cy, cz));
}
