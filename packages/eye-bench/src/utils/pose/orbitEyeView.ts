import { mat4 } from 'wgpu-matrix';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import type { BenchPose } from '../../../@types/pose/BenchPose';
import { BENCH_FOV_Y_DEG, EYE_CENTRE_MM, EYE_EXTENT_MM } from '../../data/eyeBench.constants';

const DEG = Math.PI / 180;
/** Keeps the near plane positive, and in front of a section seen from the closest zoom. */
const MIN_NEAR_MM = 0.05;

/** The orbit camera looking at the pan target, in the eye frame the renderer draws in. */
export function orbitEyeView(pose: BenchPose, pupilRadiusMm: number, aspect: number): EyeView {
  const yaw = pose.yawDeg * DEG;
  const pitch = pose.pitchDeg * DEG;
  const target: [number, number, number] = [
    EYE_CENTRE_MM[0] + pose.panMm[0],
    EYE_CENTRE_MM[1] + pose.panMm[1],
    EYE_CENTRE_MM[2] + pose.panMm[2],
  ];
  const cameraPosMm: [number, number, number] = [
    target[0] + pose.distMm * Math.cos(pitch) * Math.sin(yaw),
    target[1] + pose.distMm * Math.sin(pitch),
    target[2] + pose.distMm * Math.cos(pitch) * Math.cos(yaw),
  ];
  // The planes follow the camera's range to the eye itself, which a pan leaves off the view axis.
  const range = Math.hypot(
    cameraPosMm[0] - EYE_CENTRE_MM[0],
    cameraPosMm[1] - EYE_CENTRE_MM[1],
    cameraPosMm[2] - EYE_CENTRE_MM[2],
  );
  const projection = mat4.perspective(
    BENCH_FOV_Y_DEG * DEG,
    aspect,
    Math.max(MIN_NEAR_MM, range - EYE_EXTENT_MM),
    range + EYE_EXTENT_MM,
  );
  const view = mat4.lookAt(cameraPosMm, target, [0, 1, 0]);
  return { viewProj: mat4.multiply(projection, view) as Float32Array, cameraPosMm, pupilRadiusMm };
}
