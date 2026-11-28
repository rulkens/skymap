/** The wheel between the whole eye and the fovea is one path: in through the pupil onto the
 * turntable and back out the same way, every notch the same share of the range to what is looked
 * at, and no notch turning or shifting the picture out of proportion. */
import { describe, expect, it } from 'vitest';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { paramsSearch } from '../../../../src/params/utils/paramsSearch';
import { initialAppState } from '../../../../src/store/initialAppState';
import { orbitBy, paramsSlice, zoomBy } from '../../../../src/state/params/paramsSlice';
import { cameraSteps } from './cameraSteps';

const NOTCH = 0.97;
const STEP = -Math.log(NOTCH);
const open = (search: string): ParamsSlice => initialAppState(search).params as ParamsSlice;
const atStandoff = (state: ParamsSlice) =>
  state.values.siteId === 'fovea' && (state.values.rangeMm as number) < 0.4501;
const wholeEye = (state: ParamsSlice) =>
  state.values.siteId === '' && (state.values.distMm as number) >= 60;
const wheelIn = (state: ParamsSlice) => cameraSteps(state, () => zoomBy(NOTCH), atStandoff);
const wheelOut = (state: ParamsSlice) => cameraSteps(state, () => zoomBy(1 / NOTCH), wholeEye);

describe('the wheel between the whole eye and the fovea', () => {
  it('goes in from the default view to the pit and back out, on the axis at one rate', () => {
    const way = wheelIn(open(''));
    expect(atStandoff(way.state)).toBe(true);
    const back = wheelOut(way.state);
    for (const [steps, sign] of [
      [way.steps.slice(0, -1), -1],
      [back.steps, 1],
    ] as const) {
      for (const step of steps) {
        expect(step.zoom * sign).toBeCloseTo(STEP, 9);
        expect(step.turnRad).toBeLessThan(1e-7);
        expect(step.offAxisMm).toBeLessThan(1e-9);
      }
    }
    // The turntable holds the camera inside its band, the orbit outside, both ways.
    expect(way.steps.find((step) => step.arm === 'site')!.rangeMm).toBeLessThan(12);
    expect(back.steps.find((step) => step.arm === 'body')!.rangeMm).toBeGreaterThan(13);
    // Back on the default view but for the distance the last notch left: no roll, no target.
    expect(paramsSearch(back.state.values)).toMatch(/^dist=6\d\.\d\d$/);
  });

  it.each(['?yaw=8&pitch=4', '?yaw=-12&dist=25', '?yaw=5&pitch=-9&dist=140'])(
    'lines an aimed view (%s) up with the pupil on the way in, a little per notch',
    (search) => {
      const { state, steps } = wheelIn(open(search));
      expect(atStandoff(state)).toBe(true);
      for (const step of steps.slice(0, -1)) {
        expect(-step.zoom).toBeGreaterThan(0.7 * STEP);
        expect(-step.zoom).toBeLessThan(1.3 * STEP);
        // Under half a degree and a few pixels, against the 13 px a notch's zoom moves the edge.
        expect(step.turnRad).toBeLessThan(0.008);
        expect(step.pitPx).toBeLessThan(10);
      }
      // On the axis by the pupil's plane, 18.6 mm from the pit.
      for (const step of steps.filter((s) => s.rangeMm < 18.6)) {
        expect(step.offAxisMm).toBeLessThan(1);
      }
    },
  );

  it('leaves a view that is not aimed into the pupil a free zoom about its target', () => {
    for (const search of ['?yaw=35&pitch=20', '?yaw=110&pitch=15&dist=8&tx=9&tz=-6', '?yaw=180']) {
      const from = open(search);
      const { state, steps } = cameraSteps(
        from,
        () => zoomBy(NOTCH),
        () => false,
        80,
      );
      expect(steps.every((step) => step.arm === 'body' && step.turnRad < 1e-9)).toBe(true);
      expect({ ...state.values, distMm: 0 }).toEqual({ ...from.values, distMm: 0 });
      expect(state.values.distMm).toBeLessThan(from.values.distMm as number);
    }
  });

  it('keeps the eye’s centre as the orbit target all the way in to the turntable', () => {
    for (const notches of [20, 50, 57]) {
      const { values } = cameraSteps(
        open(''),
        () => zoomBy(NOTCH),
        () => false,
        notches,
      ).state;
      expect(values).toMatchObject({ siteId: '', targetXMm: 0, targetYMm: 0, targetZMm: 0 });
    }
  });

  it('never snaps a view onto the axis in one notch, in a 3 % notch or a mouse’s 12 %', () => {
    // Just out of the turntable, looking 12° off the axis: the funnel has one notch left.
    for (const factor of [NOTCH, 0.88]) {
      const from = open('?yaw=12&dist=2.6');
      const { steps } = cameraSteps(
        from,
        () => zoomBy(factor),
        () => false,
        12,
      );
      // The turntable's own funnel turns 80° per e-fold of range.
      for (const step of steps) expect(step.turnRad).toBeLessThan(1.5 * -Math.log(factor));
    }
  });

  it('never throws the camera out of the globe by a drag after the turntable lets go', () => {
    const released = paramsSlice.reducer(open('?site=fovea&range=12.9'), zoomBy(1 / NOTCH));
    expect(released.values.siteId).toBe('');
    for (const [dxPx, dyPx] of [
      [40, 0],
      [0, 40],
      [-30, 30],
    ] as const) {
      const { steps } = cameraSteps(
        released,
        () => orbitBy({ dxPx, dyPx, viewportPx: [1200, 900] }),
        () => false,
        30,
      );
      // Round the eye's centre, 2.3 mm off it: well inside the 12 mm globe.
      for (const step of steps) expect(step.centreMm).toBeLessThan(3);
    }
  });
});
