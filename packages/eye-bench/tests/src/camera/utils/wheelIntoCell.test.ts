/** The cell is the fovea's next rung, about the same nucleus: a wheel in from the fovea's turntable
 * hands over to the cell's free orbit where it stands, the orbit goes round under the retina and
 * over the top, and a wheel out from anywhere is funnelled up over the cell back onto the fovea's. */
import { describe, expect, it } from 'vitest';
import type { ParamsSlice } from '../../../../@types/state/ParamsSlice';
import { clampedSitePose } from '../../../../src/camera/arms/site/utils/clampedSitePose';
import { sitePoseFromBodyArm } from '../../../../src/camera/arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../../../../src/camera/arms/site/utils/sitePoseToBodyArm';
import { siteFrameOf } from '../../../../src/camera/utils/siteFrameOf';
import { paramsSearch } from '../../../../src/params/utils/paramsSearch';
import { initialAppState } from '../../../../src/store/initialAppState';
import { orbitBy, zoomBy } from '../../../../src/state/params/paramsSlice';
import { cameraSteps } from './cameraSteps';

const CELL = siteFrameOf('ganglion');
const DEG = Math.PI / 180;
const NOTCH = 0.97;
const STEP = -Math.log(NOTCH);
const open = (search: string): ParamsSlice => initialAppState(search).params as ParamsSlice;

describe('the cell rung', () => {
  it('takes the camera from the fovea’s turntable as it wheels in, without a jump', () => {
    const { state, steps } = cameraSteps(
      open('?cells=1&site=fovea&heading=60&elev=70&range=2.8'),
      () => zoomBy(NOTCH),
      (s) => s.values.siteId === 'ganglion' && (s.values.rangeMm as number) < 0.0301,
    );
    expect(state.values.siteId).toBe('ganglion');
    expect(state.values.headingDeg as number).toBeCloseTo(60, 9);
    expect(state.values.elevationDeg as number).toBeCloseTo(70, 9);
    // Both rungs scale the range to the nucleus: one rate, no turn, through the hand-over at 0.8 mm.
    const handOver = steps.findIndex((step) => step.rangeMm < 0.8);
    expect(steps[handOver - 1]!.rangeMm).toBeGreaterThan(0.8);
    for (const step of steps.slice(0, -1)) {
      expect(-step.zoom).toBeCloseTo(STEP, 9);
      expect(step.turnRad).toBeLessThan(1e-7);
    }
  });

  it('orbits under the retina and on over the top, a little per drag, its link kept', () => {
    let state = open('?cells=1&site=ganglion&heading=30&elev=10&range=0.1');
    const seen: number[] = [];
    const { steps } = cameraSteps(
      state,
      () => orbitBy({ dxPx: 0, dyPx: -12, viewportPx: [1600, 900] }),
      (s) => {
        seen.push(s.values.elevationDeg as number);
        state = s;
        return seen.length > 400;
      },
    );
    expect(Math.min(...seen)).toBeLessThan(-80);
    expect(Math.max(...seen)).toBeGreaterThan(100);
    for (const step of steps) {
      expect(step.arm).toBe('site');
      expect(step.turnRad).toBeLessThan(0.05);
      expect(Math.abs(step.zoom)).toBeLessThan(1e-9);
    }
    for (const elev of ['-60.00', '135.00', '-150.00']) {
      const search = `cells=1&site=ganglion&heading=30.00&elev=${elev}&range=0.1000`;
      expect(paramsSearch(open(`?${search}`).values)).toBe(search);
    }
  });

  it('has no ground: a camera below the cell or past the top stays where it is', () => {
    for (const elevationDeg of [-60, -90, 135, 180]) {
      const pose = {
        siteId: CELL.id,
        headingRad: 1,
        elevationRad: elevationDeg * DEG,
        rangeM: 1e-4,
      };
      expect(clampedSitePose(pose, CELL)).toEqual(pose);
    }
    // Straight below, the heading is read from the basis, as straight above.
    const below = sitePoseToBodyArm(
      { ...{ siteId: CELL.id, headingRad: 2, rangeM: 1e-4 }, elevationRad: -Math.PI / 2 },
      CELL,
    );
    expect(sitePoseFromBodyArm(below, CELL).headingRad).toBeCloseTo(2, 9);
  });

  it.each([
    ['below the cell', 'heading=40&elev=-60'],
    ['upside down over it', 'heading=40&elev=150'],
    ['beside it', 'heading=40&elev=0'],
  ])('lifts a camera %s up over it on the way out and hands it to the fovea', (_, pose) => {
    const { state, steps } = cameraSteps(
      open(`?cells=1&site=ganglion&${pose}&range=0.1`),
      () => zoomBy(1 / NOTCH),
      (s) => s.values.siteId === 'fovea',
    );
    // Over the cell at its release, the fovea takes it at the zenith with the heading it had.
    expect(state.values).toMatchObject({ siteId: 'fovea', elevationDeg: 90 });
    expect(state.values.headingDeg as number).toBeCloseTo(40, 6);
    expect(state.values.rangeMm as number).toBeGreaterThan(1.6);
    // Half a turn over the funnel's 44 notches at most: under 5° a notch, at one rate.
    for (const step of steps) {
      expect(step.turnRad).toBeLessThan(0.08);
      expect(step.zoom).toBeCloseTo(STEP, 9);
    }
  });
});
