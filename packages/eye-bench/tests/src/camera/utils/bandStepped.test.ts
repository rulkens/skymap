/** A wheel through the engage band moves the picture smoothly: no step of the hand-over jumps the
 * eye, the view direction or the roll, zooming in or back out. */
import { describe, expect, it } from 'vitest';
import type { BodyFixedPose } from '../../../../../../src/@types/camera/pose/BodyFixedPose';
import type { SitePose } from '../../../../../../src/@types/camera/pose/SitePose';
import { bodyFixedEyeM } from '../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { sitePoseToBodyArm } from '../../../../src/camera/arms/site/utils/sitePoseToBodyArm';
import { benchPoseOfBodyFixed } from '../../../../src/camera/utils/benchPoseOfBodyFixed';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { defaultParamValues } from '../../../../src/params/utils/defaultParamValues';
import { putCamera } from '../../../../src/params/utils/putCamera';
import { paramsSlice, zoomBy } from '../../../../src/state/params/paramsSlice';

const FOVEA = siteFrameOf('fovea');
const DEG = Math.PI / 180;
const NOTCH = 0.97;

/** The body orbit looking at the fovea from `rangeMm`, the way a focus move leaves it. */
function lookingAtFovea(headingDeg: number, elevationDeg: number, rangeMm: number): ParamsSlice {
  const pose: SitePose = {
    siteId: FOVEA.id,
    headingRad: headingDeg * DEG,
    elevationRad: elevationDeg * DEG,
    rangeM: rangeMm / 1000,
  };
  const values = defaultParamValues();
  putCamera(values, { arm: 'body', pose: benchPoseOfBodyFixed(sitePoseToBodyArm(pose, FOVEA)) });
  return { values, focus: 'fovea', flight: null };
}

function largestStep(state: ParamsSlice, factor: number, notches: number) {
  let worst = { travel: 0, turn: 0 };
  let arms = new Set<string>();
  let before: BodyFixedPose = bodyFixedOf(cameraOf(state.values));
  for (let i = 0; i < notches; i++) {
    state = paramsSlice.reducer(state, zoomBy(factor));
    const camera = cameraOf(state.values);
    arms = arms.add(camera.arm);
    const after = bodyFixedOf(camera);
    const [a, b] = [bodyFixedEyeM(before), bodyFixedEyeM(after)];
    const range = Math.hypot(...a.map((m, k) => m - FOVEA.pointRootM[k]!));
    worst = {
      travel: Math.max(worst.travel, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / range),
      turn: Math.max(
        worst.turn,
        ...after.basisLocal.map((x, k) => Math.abs(x - before.basisLocal[k]!)),
      ),
    };
    before = after;
  }
  return { state, worst, arms };
}

describe('the band hand-over under the wheel', () => {
  it.each([
    [180, 89.95],
    [180, 65],
    [90, 65],
  ])('heading %s°, elevation %s°: in from 20 mm and back out, step by step', (heading, elev) => {
    const zoomIn = largestStep(lookingAtFovea(heading, elev, 20), NOTCH, 90);
    const zoomOut = largestStep(zoomIn.state, 1 / NOTCH, 90);
    for (const { worst } of [zoomIn, zoomOut]) {
      // A notch moves the eye 3 % of its distance; the view and roll stay put.
      expect(worst.travel).toBeLessThan(0.05);
      expect(worst.turn).toBeLessThan(2e-3);
    }
    // On the axis the turntable takes over. Off it the orbit keeps the camera: to the side the
    // rolls differ, and below the axis the release band leaves the turntable no tilt this far out.
    expect(zoomIn.arms.has('site')).toBe(elev > 89);
  });
});
