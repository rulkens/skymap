/** A wheel out of the fovea never meets a wall: the turntable eases onto its way in (parallel to the
 * optical axis, through the nucleus), hands the camera to the body arm where it stands, roll and
 * all, and the orbit zooms on out at the same rate, sliding onto the default view's axis by the
 * whole eye; a wheel back in returns to the turntable with the heading it left. */
import { describe, expect, it } from 'vitest';
import type { BenchSitePose } from '../../../../@types/camera/BenchSitePose';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { defaultParamValues } from '../../../../src/params/utils/defaultParamValues';
import { putCamera } from '../../../../src/params/utils/putCamera';
import { zoomBy } from '../../../../src/state/params/paramsSlice';
import { cameraSteps } from './cameraSteps';

const FOVEA = siteFrameOf('fovea');
const DEG = Math.PI / 180;
const NOTCH = 1 / 0.97;
const STEP = Math.log(NOTCH);

function onTurntable(pose: Omit<BenchSitePose, 'siteId'>): ParamsSlice {
  const values = defaultParamValues();
  putCamera(values, { arm: 'site', pose: { siteId: FOVEA.id, ...pose } });
  return { values, flight: null };
}
const wholeEye = (state: ParamsSlice) =>
  state.values.siteId === '' && (state.values.distMm as number) >= 60;

describe('wheeling out of the fovea', () => {
  it.each([
    ['the zenith', { headingRad: 180 * DEG, elevationRad: 90 * DEG, rangeM: 3e-3 }],
    ['a tilted view', { headingRad: 150 * DEG, elevationRad: 45 * DEG, rangeM: 5e-3 }],
    ['upside down', { headingRad: 0, elevationRad: 30 * DEG, rangeM: 3e-3 }],
    ['the bowl limit', { headingRad: 60 * DEG, elevationRad: 12 * DEG, rangeM: 4e-3 }],
    [
      'a panned view',
      {
        headingRad: 120 * DEG,
        elevationRad: 50 * DEG,
        rangeM: 3e-3,
        panM: [2e-3, -2e-3, 0] as [number, number, number],
      },
    ],
  ])('from %s, notch by notch to the whole eye and back in', (_, pose) => {
    const out = cameraSteps(onTurntable(pose), () => zoomBy(NOTCH), wholeEye);
    expect(wholeEye(out.state)).toBe(true);
    // The funnel lifts the camera onto the axis at most 2.5° a notch, and never rolls it: the
    // heading it had goes out as the orbit's roll.
    for (const step of out.steps) expect(step.turnRad).toBeLessThan(0.045);
    expect(Math.cos((out.state.values.rollDeg as number) * DEG + pose.headingRad)).toBeCloseTo(-1);
    for (const id of ['yawDeg', 'pitchDeg', 'targetXMm', 'targetYMm', 'targetZMm'] as const) {
      expect(Math.abs(out.state.values[id] as number)).toBeLessThan(1e-9);
    }
    // No change of rate where the body arm takes over (the last of a pan still closing shifts the
    // range to the nucleus a few percent), nor after it.
    const released = out.steps.findIndex((step) => step.arm === 'body');
    // The releasing notch is still the turntable's.
    for (const step of out.steps.slice(released - 3, released + 1)) {
      expect(Math.abs(step.zoom / STEP - 1)).toBeLessThan(0.1);
    }
    // The orbit slides from the way in onto the default view's aim, 0.55 mm, which shifts the range
    // to the nucleus by under 1.5 µm a notch (the shift goes as the slide squared).
    for (const step of out.steps.slice(released + 1)) {
      expect(Math.abs(step.zoom - STEP)).toBeLessThan(2.5e-5);
    }

    const back = cameraSteps(
      out.state,
      () => zoomBy(1 / NOTCH),
      (s) => s.values.siteId !== '',
    );
    expect(back.state.values).toMatchObject({ siteId: 'fovea', elevationDeg: 90 });
    expect(back.state.values.headingDeg as number).toBeCloseTo(pose.headingRad / DEG, 6);
    for (const step of back.steps) {
      // Exact on the turntable; the orbit's slide back onto the way in, as on the way out.
      expect(Math.abs(-step.zoom - STEP)).toBeLessThan(step.arm === 'site' ? 1e-9 : 2.5e-5);
      expect(step.turnRad).toBeLessThan(1e-7);
    }
  });
});
