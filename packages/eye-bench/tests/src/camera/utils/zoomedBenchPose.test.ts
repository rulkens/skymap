/** The wheel between the whole eye and the fovea is one path: in through the pupil onto the
 * turntable and back out the same way, every notch the same share of the range to what is looked
 * at, and no notch turning or shifting the picture out of proportion. */
import { describe, expect, it } from 'vitest';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { paramsSearch } from '../../../../src/params/utils/paramsSearch';
import { initialAppState } from '../../../../src/store/initialAppState';
import { orbitBy, paramsSlice, zoomBy } from '../../../../src/state/params/paramsSlice';
import { cameraSteps } from './cameraSteps';

const FOVEA = siteFrameOf('fovea');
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
  it('goes in from the default view onto the way in to the nucleus and back out, one path at one rate', () => {
    const way = wheelIn(open('?cells=0'));
    expect(atStandoff(way.state)).toBe(true);
    const back = wheelOut(way.state);
    // The way in runs parallel to the optical axis through the nucleus, 0.55 mm off it.
    const lineMm = Math.hypot(FOVEA.pointRootM[0], FOVEA.pointRootM[1]) * 1000;
    for (const [steps, sign] of [
      [way.steps.slice(0, -1), -1],
      [back.steps, 1],
    ] as const) {
      steps.forEach((step, i) => {
        // The view never turns: it slides sideways onto the way in and back, a little per notch,
        // the orbit eased by the log range left (to the release range in, to home's range out).
        expect(step.turnRad).toBeLessThan(1e-7);
        expect(step.offAxisMm).toBeLessThanOrEqual(lineMm + 1e-9);
        const before = i === 0 ? (sign < 0 ? 0 : lineMm) : steps[i - 1]!.offAxisMm;
        expect((step.offAxisMm - before) * -sign).toBeGreaterThanOrEqual(-1e-12);
        expect(Math.abs(step.offAxisMm - before)).toBeLessThan(0.011);
        if (step.arm === 'site') {
          expect(step.zoom * sign).toBeCloseTo(STEP, 9);
          expect(step.offAxisMm).toBeCloseTo(lineMm, 9);
        } else {
          // The orbit scales the range to the point it looks at; the slide shifts the range to
          // the nucleus by under 1.5 µm a notch (the shift goes as the slide squared).
          expect(Math.abs(step.zoom * sign - STEP)).toBeLessThan(2.5e-5);
        }
      });
    }
    // The turntable holds the camera inside its band, the orbit outside, both ways.
    expect(way.steps.find((step) => step.arm === 'site')!.rangeMm).toBeLessThan(12);
    expect(back.steps.find((step) => step.arm === 'body')!.rangeMm).toBeGreaterThan(13);
    // Back on the default view but for the distance the last notch left: no roll, no target.
    expect(paramsSearch(back.state.values)).toMatch(/^cells=0&dist=6\d(\.\d\d?)?$/);
  });

  it('turns a view wheeled out of the fovea onto the default view’s aim by its distance', () => {
    // An aimed view, and the turntable funnelled onto the way in (its heading goes out as roll).
    for (const search of ['?yaw=-12&dist=25', '?site=fovea&heading=150&elev=80&range=11']) {
      const { state, steps } = wheelOut(open(search));
      expect(paramsSearch(state.values)).toMatch(/^(roll=30&)?dist=6\d(\.\d\d?)?$/);
      // A little per notch, never faster than the turntable's own funnel (2.5° a notch).
      for (const step of steps) {
        expect(step.zoom).toBeGreaterThan(0.7 * STEP);
        expect(step.turnRad).toBeLessThan(0.045);
      }
    }
  });

  it.each(['?yaw=8&pitch=4', '?yaw=-12&dist=25', '?yaw=5&pitch=-9&dist=140'])(
    'lines an aimed view (%s) up with the pupil on the way in, a little per notch',
    (search) => {
      const { state, steps } = wheelIn(open(`${search}&cells=0`));
      expect(atStandoff(state)).toBe(true);
      for (const step of steps.slice(0, -1)) {
        expect(-step.zoom).toBeGreaterThan(0.7 * STEP);
        expect(-step.zoom).toBeLessThan(1.3 * STEP);
        // Under half a degree, and the nucleus moving no more than the 13 px a notch's zoom moves
        // the edge (the turn alone shifts the picture 0.008 · 1680 px).
        expect(step.turnRad).toBeLessThan(0.008);
        expect(step.pivotPx).toBeLessThan(13);
      }
      // On the way in (0.55 mm off the axis) by the pupil's plane, 18.7 mm from the nucleus.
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

  it('keeps the orbit target by the eye’s centre all the way in to the turntable', () => {
    for (const notches of [20, 50, 57]) {
      const { values } = cameraSteps(
        open(''),
        () => zoomBy(NOTCH),
        () => false,
        notches,
      ).state;
      // The view axis's point nearest the centre: level with it, at most the way in's 0.55 mm off.
      expect(values.siteId).toBe('');
      expect(values.targetZMm as number).toBeCloseTo(0, 9);
      expect(Math.hypot(values.targetXMm as number, values.targetYMm as number)).toBeLessThan(0.56);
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
      // Round the eye's centre, at most 3.1 mm off it (3.07 measured): well inside the 12 mm globe.
      for (const step of steps) expect(step.centreMm).toBeLessThan(3.1);
    }
  });
});
