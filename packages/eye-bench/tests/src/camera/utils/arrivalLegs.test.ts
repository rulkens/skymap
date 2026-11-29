/** A flight into the fovea and back out is one move: it never stops between its legs, its dolly
 * runs down the optical axis through the pupil whatever the start, it lands on the turntable, and
 * a gesture at any frame takes the camera over where it is. */
import { describe, expect, it } from 'vitest';
import { PUPIL_RADIUS_MIN_MM } from '../../../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { paramsSearch } from '../../../../src/params/utils/paramsSearch';
import { parseParamsUrl } from '../../../../src/params/utils/parseParamsUrl';
import { sitesOf } from '../../../../src/params/utils/sitesOf';
import { initialAppState } from '../../../../src/store/initialAppState';
import {
  flewTo,
  flightStepped,
  orbitBy,
  paramsSlice,
} from '../../../../src/state/params/paramsSlice';
import { cameraSteps } from './cameraSteps';

const FRAME_MS = 1000 / 60;
const open = (search: string): ParamsSlice => initialAppState(search).params as ParamsSlice;
const fly = (from: ParamsSlice, to: 'eye' | 'fovea') =>
  cameraSteps(
    paramsSlice.reducer(from, flewTo(to)),
    () => flightStepped(FRAME_MS),
    (state) => state.flight === null,
  );
const TILTED = '?site=fovea&heading=60&elev=30&range=1.5&pe=1';

describe('a flight to the fovea', () => {
  it.each(['', '?yaw=120&pitch=30&dist=40&tx=4&ty=-3', '?yaw=-170&pitch=-60&dist=150'])(
    'from "%s": one move through the pupil onto the turntable',
    (search) => {
      const { state, steps } = fly(open(search), 'fovea');
      expect(state.values).toMatchObject({ siteId: 'fovea', headingDeg: 180, elevationDeg: 90 });
      expect(state.values.rangeMm as number).toBeCloseTo(2.8, 1);
      // Past the first and before the last tenth the picture keeps moving: no stop between legs.
      const tenth = Math.floor(steps.length / 10);
      for (const step of steps.slice(tenth, -tenth)) {
        expect(Math.abs(step.zoom) + step.turnRad).toBeGreaterThan(1e-3);
      }
      // No frame moves more than a tenth of its range or turns over 7°.
      for (const step of steps) {
        expect(Math.abs(step.zoom)).toBeLessThan(0.1);
        expect(step.turnRad).toBeLessThan(0.12);
      }
      for (const step of steps.filter((s) => s.rangeMm < 26)) {
        expect(step.offAxisMm).toBeLessThan(PUPIL_RADIUS_MIN_MM);
      }
    },
  );

  it('takes longer the farther it goes, within the app’s bounds on a focus move', () => {
    const frames = (search: string) => fly(open(search), 'fovea').steps.length;
    expect(frames('?site=fovea&heading=170&elev=80&range=3')).toBe(Math.ceil(600 / FRAME_MS));
    expect(frames('')).toBeGreaterThan(75);
    expect(frames('?yaw=-170&pitch=-60&dist=150')).toBe(Math.ceil(2200 / FRAME_MS));
  });

  it('flies back out to the default view exactly', () => {
    for (const search of ['?site=fovea&range=2.8', TILTED]) {
      const { state, steps } = fly(open(search), 'eye');
      expect(paramsSearch(state.values)).toBe('');
      for (const step of steps) expect(step.turnRad).toBeLessThan(0.1);
    }
  });

  it.each([
    ['', 'fovea'],
    ['?yaw=120&pitch=30&dist=80', 'fovea'],
    [TILTED, 'eye'],
  ] as const)(
    'from "%s" to the %s: a gesture at any frame takes over without a jump',
    (search, to) => {
      let state = paramsSlice.reducer(open(search), flewTo(to));
      while (state.flight !== null) {
        state = paramsSlice.reducer(state, flightStepped(FRAME_MS));
        const still = orbitBy({ dxPx: 0, dyPx: 0, viewportPx: [1200, 900] });
        const [step] = cameraSteps(
          state,
          () => still,
          () => false,
          1,
        ).steps;
        // At most the engage's own tolerance, 2 mrad: under 4 px.
        expect(step!.turnRad).toBeLessThan(2.1e-3);
        expect(Math.abs(step!.zoom)).toBeLessThan(2.1e-3);
      }
    },
  );
});

describe('a flight to the ganglion cell', () => {
  const toGanglion = (search: string) =>
    cameraSteps(
      paramsSlice.reducer(open(search), flewTo('ganglion')),
      () => flightStepped(FRAME_MS),
      (state) => state.flight === null,
    );

  it.each(['', '?site=fovea&range=2.8', '?cells=1&site=fovea&heading=60&elev=50&range=1.5&pe=1'])(
    'from "%s": by the fovea, onto the ganglion turntable, with Cells on',
    (search) => {
      const { state, steps } = toGanglion(search);
      expect(state.values).toMatchObject({ cells: true, siteId: 'ganglion', elevationDeg: 90 });
      expect(state.values.rangeMm as number).toBeCloseTo(0.187, 3);
      // From outside, the way in is the fovea's, through the pupil.
      for (const step of steps.filter((s) => s.rangeMm < 26 && s.rangeMm > 3)) {
        expect(step.offAxisMm).toBeLessThan(PUPIL_RADIUS_MIN_MM);
      }
      for (const step of steps) expect(step.turnRad).toBeLessThan(0.12);
    },
  );

  it('flies back out to the default view by the fovea, with the cells left on', () => {
    const { state, steps } = fly(open('?cells=1&site=ganglion&range=0.03&pe=0.2'), 'eye');
    expect(paramsSearch(state.values)).toBe('cells=1');
    for (const step of steps.filter((s) => s.rangeMm < 26 && s.rangeMm > 3)) {
      expect(step.offAxisMm).toBeLessThan(PUPIL_RADIUS_MIN_MM);
    }
  });

  it('flies out of the chromatin from where the camera is, with no jump', () => {
    const { state, steps } = fly(open('?cells=1&site=ganglion&elev=-40&range=0.00002'), 'eye');
    expect(paramsSearch(state.values)).toBe('cells=1');
    // It eases off from rest (a floor at 20 µm would take the first frame 7 e-folds out).
    expect(Math.abs(steps[0]!.zoom)).toBeLessThan(1e-3);
    for (const step of steps) expect(Math.abs(step.zoom)).toBeLessThan(0.25);
  });

  it('keeps a µm turntable pose through the link', () => {
    const search = 'cells=1&site=ganglion&heading=30&elev=40&range=0.0315&pe=0.12';
    expect(paramsSearch(open(`?${search}`).values)).toBe(search);
  });

  it('takes the camera only while Cells is on', () => {
    const ids = (search: string) => sitesOf(parseParamsUrl(search)).map(({ id }) => id);
    expect(ids('')).toEqual(['fovea']);
    expect(ids('?cells=1')).toEqual(['fovea', 'ganglion']);
    expect(ids('?scene=cell&cells=1')).toEqual([]);
  });
});
