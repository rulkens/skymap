/** A wheel out of the fovea never meets a wall: the turntable eases onto the optical axis, hands the
 * camera to the body arm with the eye focused, and the orbit zooms on out to the whole eye, no
 * notch jumping the eye, the view direction or the roll on the way. */
import { describe, expect, it } from 'vitest';
import type { BodyFixedPose } from '../../../../../../src/@types/camera/pose/BodyFixedPose';
import { bodyFixedEyeM } from '../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import type { BenchSitePose } from '../../../../@types/camera/BenchSitePose';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { bodyFixedOf } from '../../../../src/camera/utils/bodyFixedOf';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { cameraOf } from '../../../../src/params/utils/cameraOf';
import { defaultParamValues } from '../../../../src/params/utils/defaultParamValues';
import { putCamera } from '../../../../src/params/utils/putCamera';
import { paramsSlice, zoomBy } from '../../../../src/state/params/paramsSlice';

const FOVEA = siteFrameOf('fovea');
const DEG = Math.PI / 180;
const NOTCH = 1 / 0.97;

function onTurntable(pose: Omit<BenchSitePose, 'siteId'>): ParamsSlice {
  const values = defaultParamValues();
  putCamera(values, { arm: 'site', pose: { siteId: FOVEA.id, ...pose } });
  return { values, focus: 'fovea', flight: null };
}

/** The angle of the turn between two camera bases (rad): where it looks and how it rolls. */
function turnRad(a: BodyFixedPose, b: BodyFixedPose): number {
  const [p, q] = [a.basisLocal, b.basisLocal];
  const trace = p.reduce((sum, x, i) => sum + x * q[i]!, 0);
  return Math.acos(Math.min(1, Math.max(-1, (trace - 1) / 2)));
}

describe('wheeling out of the fovea', () => {
  it.each([
    ['the zenith', { headingRad: 180 * DEG, elevationRad: 89.9 * DEG, rangeM: 3e-3 }],
    ['a tilted view', { headingRad: 150 * DEG, elevationRad: 45 * DEG, rangeM: 5e-3 }],
    ['upside down', { headingRad: 0, elevationRad: 30 * DEG, rangeM: 3e-3 }],
    ['the bowl limit', { headingRad: 60 * DEG, elevationRad: 12 * DEG, rangeM: 4e-3 }],
  ])('from %s, notch by notch to the whole eye', (_, pose) => {
    let state = onTurntable(pose);
    let before = bodyFixedOf(cameraOf(state.values));
    let worst = { travel: 0, turn: 0 };
    for (let i = 0; i < 400 && (state.values.distMm as number) < 60; i++) {
      state = paramsSlice.reducer(state, zoomBy(NOTCH));
      const after = bodyFixedOf(cameraOf(state.values));
      const [a, b] = [bodyFixedEyeM(before), bodyFixedEyeM(after)];
      const range = Math.hypot(...a.map((m, k) => m - FOVEA.pointRootM[k]!));
      worst = {
        travel: Math.max(worst.travel, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / range),
        turn: Math.max(worst.turn, turnRad(before, after)),
      };
      before = after;
    }
    // A 3 % notch moves the eye a few % of its range, and turns the view a few degrees at most.
    expect(worst.travel).toBeLessThan(0.1);
    expect(worst.turn).toBeLessThan(0.12);
    expect(state.focus).toBe('eye');
    expect(state.values).toMatchObject({ siteId: '', distMm: expect.closeTo(60, -1) });
    // Out along the optical axis: the orbit looks into the eye from the front, round its centre.
    for (const id of ['yawDeg', 'pitchDeg', 'targetXMm', 'targetYMm', 'targetZMm'] as const) {
      expect(Math.abs(state.values[id] as number)).toBeLessThan(0.1);
    }
  });
});
