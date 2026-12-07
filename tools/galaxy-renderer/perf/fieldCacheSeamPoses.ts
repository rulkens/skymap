import type { FieldPerfPose } from '../@types/perf/FieldPerfPose';
import { eyeFixedPose } from '../src/engine/camera/utils/eyeFixedPose';
import { orbitEye } from '../src/engine/camera/orbitEye';
import { FIELD_PERF_POSES } from './fieldPerfPoses';

const sun = FIELD_PERF_POSES.find((p) => p.name === 'sun-centre')!.pose;
const sunEye = orbitEye(sun.az, sun.el, sun.dist, sun.target ?? [0, 0, 0]);

/**
 * Two looks from the Sun's eye that put the direction cache's weakest texels
 * mid-screen: a cube edge (the view axis halfway between the X and Z faces),
 * and a cube corner (el = atan(1/√2), where three faces meet).
 */
export const FIELD_CACHE_SEAM_POSES: readonly FieldPerfPose[] = [
  { name: 'seam-edge', pose: eyeFixedPose(sunEye, Math.PI / 4, 0.03, sun.dist) },
  { name: 'seam-corner', pose: eyeFixedPose(sunEye, Math.PI / 4, 0.6155, sun.dist) },
];
