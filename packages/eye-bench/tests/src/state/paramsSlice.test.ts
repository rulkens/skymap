/** Reducer contracts: gesture directions, the camera limits, the pan frame, edits and measurements. */
import { describe, expect, it } from 'vitest';
import {
  BENCH_DIST_MAX_MM,
  BENCH_DIST_MIN_MM,
  BENCH_PAN_LIMIT_MM,
  BENCH_PITCH_LIMIT_DEG,
} from '../../../src/data/eyeBench.constants';
import {
  flewTo,
  flightStepped,
  orbitBy,
  panBy,
  paramsSlice,
  resetCamera,
  resetGroup,
  setMeasured,
  setParam,
  zoomBy,
} from '../../../src/state/params/paramsSlice';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';
import type { ParamsSlice } from '../../../@types/state/ParamsSlice';

const VIEWPORT: [number, number] = [1600, 900];
const start = () => ({ values: defaultParamValues() });
const reduce = (
  state: Pick<ParamsSlice, 'values'>,
  action: Parameters<typeof paramsSlice.reducer>[1],
) => paramsSlice.reducer({ flight: null, ...state }, action).values;

describe('paramsSlice camera', () => {
  it('turns the eye with the pointer: dragging right lowers yaw, dragging down raises pitch', () => {
    const values = reduce(start(), orbitBy({ dxPx: 100, dyPx: 50, viewportPx: VIEWPORT }));
    expect(values.yawDeg as number).toBeCloseTo(-28.65, 1);
    expect(values.pitchDeg as number).toBeCloseTo(14.32, 1);
  });

  it('stops pitch short of the pole and wraps yaw', () => {
    expect(reduce(start(), orbitBy({ dxPx: 0, dyPx: 1e6, viewportPx: VIEWPORT })).pitchDeg).toBe(
      BENCH_PITCH_LIMIT_DEG,
    );
    const near = { values: { ...defaultParamValues(), yawDeg: 179 } };
    expect(
      reduce(near, orbitBy({ dxPx: -10, dyPx: 0, viewportPx: VIEWPORT })).yawDeg as number,
    ).toBeCloseTo(-178.1, 1);
  });

  it('zooms a view from the side by the gesture factor and stops at both ends', () => {
    const side = () => ({ values: { ...defaultParamValues(), yawDeg: 90 } });
    expect(reduce(side(), zoomBy(2)).distMm).toBe(120);
    expect(reduce(side(), zoomBy(1e6)).distMm).toBe(BENCH_DIST_MAX_MM);
    expect(reduce(side(), zoomBy(1e-6)).distMm).toBe(BENCH_DIST_MIN_MM);
  });

  it('turns the eye with the pointer under a roll too', () => {
    // Rolled a quarter turn, the picture's right is the eye's +y: a drag right lowers the pitch.
    const rolled = { values: { ...defaultParamValues(), rollDeg: 90 } };
    const values = reduce(rolled, orbitBy({ dxPx: 100, dyPx: 0, viewportPx: VIEWPORT }));
    expect(values.yawDeg as number).toBeCloseTo(0, 9);
    expect(values.pitchDeg as number).toBeCloseTo(-28.65, 1);
    const panned = reduce(rolled, panBy({ dxPx: 100, dyPx: 0, viewportPx: VIEWPORT }));
    expect(panned.targetXMm as number).toBeCloseTo(0, 9);
    expect(panned.targetYMm as number).toBeCloseTo(-100 * 60 * 0.0016);
  });

  it('pans along the camera axes so the world follows the pointer', () => {
    // Facing the eye (yaw 0, pitch 0): camera right is +x, up is +y.
    const k = 60 * 0.0016;
    const facing = reduce(start(), panBy({ dxPx: 100, dyPx: 50, viewportPx: VIEWPORT }));
    expect(facing.targetXMm as number).toBeCloseTo(-100 * k);
    expect(facing.targetYMm as number).toBeCloseTo(50 * k);
    expect(facing.targetZMm as number).toBeCloseTo(0);
    // From the side (yaw 90) the camera's right is -z: a rightward drag moves the target +z.
    const side = reduce(
      { values: { ...defaultParamValues(), yawDeg: 90 } },
      panBy({ dxPx: 100, dyPx: 0, viewportPx: VIEWPORT }),
    );
    expect(side.targetXMm as number).toBeCloseTo(0);
    expect(side.targetZMm as number).toBeCloseTo(100 * k);
  });

  it('keeps the target within the pan limit', () => {
    const values = reduce(start(), panBy({ dxPx: 1e6, dyPx: -1e6, viewportPx: VIEWPORT }));
    expect(values.targetXMm).toBe(-BENCH_PAN_LIMIT_MM);
    expect(values.targetYMm).toBe(-BENCH_PAN_LIMIT_MM);
  });

  it('resets only the camera', () => {
    const moved = reduce(start(), orbitBy({ dxPx: 40, dyPx: 40, viewportPx: VIEWPORT }));
    const edited = reduce({ values: moved }, setParam({ id: 'pupilRadiusMm', value: 3 }));
    const reset = reduce({ values: edited }, resetCamera());
    expect(reset.yawDeg).toBe(0);
    expect(reset.pupilRadiusMm).toBe(3);
  });

  it('flies into the fovea on its turntable and back out to the whole eye on the body arm', () => {
    const side: ParamsSlice = {
      values: { ...defaultParamValues(), yawDeg: 170, targetXMm: 4 },
      flight: null,
    };
    let state = paramsSlice.reducer(side, flewTo('fovea'));
    for (let i = 0; i < 150; i++) state = paramsSlice.reducer(state, flightStepped(16));
    expect(state.flight).toBeNull();
    expect(state.values).toMatchObject({ siteId: 'fovea', yawDeg: 0, targetXMm: 0 });
    expect(state.values.rangeMm as number).toBeCloseTo(2.8, 1);
    state = paramsSlice.reducer(state, flewTo('eye'));
    for (let i = 0; i < 150; i++) state = paramsSlice.reducer(state, flightStepped(16));
    // The flight ends on the pose it computed, a rounding step off the default distance and target.
    const near = (mm: number) => expect.closeTo(mm, 9);
    expect(state.values).toEqual({
      ...defaultParamValues(),
      distMm: near(60),
      targetXMm: near(0),
      targetYMm: near(0),
      targetZMm: near(0),
    });
    const flying = paramsSlice.reducer(
      paramsSlice.reducer(side, flewTo('fovea')),
      flightStepped(16),
    );
    expect(paramsSlice.reducer(flying, zoomBy(1.1)).flight).toBeNull();
  });

  it('keeps the free body orbit close to the eye outside while the eye is focused', () => {
    // A muscle close-up: 8 mm off a target panned onto the back of the globe.
    const close = { values: { ...defaultParamValues(), yawDeg: 110, pitchDeg: 15, distMm: 8 } };
    const panned = { values: { ...close.values, targetXMm: 9, targetZMm: -6 } };
    const zoomed = reduce(panned, zoomBy(0.9));
    expect(zoomed).toMatchObject({ siteId: '', yawDeg: 110, targetXMm: 9 });
    expect(zoomed.distMm as number).toBeCloseTo(7.2);
  });

  it('resets one panel group and nothing else, not even its section’s other groups', () => {
    const groove = reduce(start(), setParam({ id: 'muscleGrooveDepthMm', value: 0.1 }));
    const edited = reduce({ values: groove }, setParam({ id: 'muscleGlossLobeRad', value: 0.2 }));
    const reset = reduce({ values: edited }, resetGroup('Fascicles (low)'));
    expect(reset.muscleGrooveDepthMm).toBe(0.05);
    expect(reset.muscleGlossLobeRad).toBe(0.2);
  });
});

describe('paramsSlice edits', () => {
  it('clamps a slider to its range and takes a toggle as a boolean', () => {
    expect(reduce(start(), setParam({ id: 'pupilRadiusMm', value: 50 })).pupilRadiusMm).toBe(4);
    expect(reduce(start(), setParam({ id: 'pupilRadiusMm', value: 0 })).pupilRadiusMm).toBe(1);
    expect(reduce(start(), setParam({ id: 'labels', value: true })).labels).toBe(true);
  });

  it('does not let a control write a read-only value', () => {
    expect(reduce(start(), setParam({ id: 'yawDeg', value: 90 })).yawDeg).toBe(0);
  });

  it('takes pass measurements and nothing else through setMeasured', () => {
    const values = reduce(start(), setMeasured({ fps: 60, yawDeg: 99, eyePassMs: null }));
    expect(values.fps).toBe(60);
    expect(values.yawDeg).toBe(0);
  });
});

describe('paramsSlice scenes', () => {
  it('opens another scene on its default view, and keeps the view on the same choice', () => {
    const turned = { values: { ...defaultParamValues(), yawDeg: 40, distMm: 7 } };
    expect(reduce(turned, setParam({ id: 'scene', value: 'cell' }))).toMatchObject({
      scene: 'cell',
      yawDeg: 0,
      distMm: 60,
    });
    expect(reduce(turned, setParam({ id: 'scene', value: 'eye' }))).toMatchObject({ yawDeg: 40 });
  });

  // The eye's default view looks down the optical axis at the fovea, where the wheel hands the
  // camera to the site arm; the cell has no sites, so the same wheel only comes closer.
  it('wheels the cell in to its closest look without a site taking the camera', () => {
    let state: Pick<ParamsSlice, 'values'> = { values: { ...defaultParamValues(), scene: 'cell' } };
    for (let i = 0; i < 300; i++) state = { values: reduce(state, zoomBy(0.97)) };
    expect(state.values.siteId).toBe('');
    expect(state.values.distMm).toBe(BENCH_DIST_MIN_MM);
  });
});
