import type { BodyFixedPose } from '../../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { paramsSlice } from '../../../../src/state/params/paramsSlice';

const PIVOT = siteFrameOf('fovea').pointRootM;
const HEIGHT_PX = 900;
const FOCAL_PX = HEIGHT_PX / 2 / Math.tan((15 * Math.PI) / 180);

/** What one step did to the picture. */
export type CameraStep = {
  readonly arm: 'body' | 'site';
  /** The eye's range to the fovea turntable's pivot (the nucleus) after the step, mm, and its log change over the step. */
  readonly rangeMm: number;
  readonly zoom: number;
  /** How far the camera turned (view and roll), rad. */
  readonly turnRad: number;
  /** How far the pivot moved on a 900 px high screen; 0 while it is behind the camera. */
  readonly pivotPx: number;
  /** The eye's distance off the optical axis, and from the eye's centre, mm. */
  readonly offAxisMm: number;
  readonly centreMm: number;
};

function pivotOnScreen(arm: BodyFixedPose): readonly [number, number] | null {
  const eye = bodyFixedEyeM(arm);
  const rel = PIVOT.map((m, i) => m - eye[i]!);
  const b = arm.basisLocal;
  const along = (k: number) => rel[0]! * b[k]! + rel[1]! * b[k + 1]! + rel[2]! * b[k + 2]!;
  return along(6) <= 0
    ? null
    : [(FOCAL_PX * along(0)) / along(6), (FOCAL_PX * along(3)) / along(6)];
}

/** Runs `action` until `done` (or `limit` steps), measuring every step. */
export function cameraSteps(
  start: ParamsSlice,
  action: (state: ParamsSlice) => Parameters<typeof paramsSlice.reducer>[1],
  done: (state: ParamsSlice) => boolean,
  limit = 600,
): { readonly state: ParamsSlice; readonly steps: readonly CameraStep[] } {
  let state = start;
  const steps: CameraStep[] = [];
  let before = bodyFixedOf(cameraOf(state.values));
  for (let i = 0; i < limit && !done(state); i++) {
    state = paramsSlice.reducer(state, action(state));
    const camera = cameraOf(state.values);
    const after = bodyFixedOf(camera);
    const [a, b] = [bodyFixedEyeM(before), bodyFixedEyeM(after)];
    const range = (eye: readonly number[]) =>
      Math.hypot(...eye.map((m, k) => m - PIVOT[k]!)) * 1000;
    const trace = before.basisLocal.reduce((sum, x, k) => sum + x * after.basisLocal[k]!, 0);
    const [p, q] = [pivotOnScreen(before), pivotOnScreen(after)];
    steps.push({
      arm: camera.arm,
      rangeMm: range(b),
      zoom: Math.log(range(b) / range(a)),
      turnRad: Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2))),
      pivotPx: p === null || q === null ? 0 : Math.hypot(p[0] - q[0], p[1] - q[1]),
      offAxisMm: Math.hypot(b[0], b[1]) * 1000,
      centreMm: Math.hypot(b[0], b[1], b[2]) * 1000,
    });
    before = after;
  }
  return { state, steps };
}
