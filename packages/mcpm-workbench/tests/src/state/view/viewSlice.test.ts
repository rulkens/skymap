import { describe, expect, it } from 'vitest';
import { defaultViewSlice, viewSlice } from '../../../../src/state/view/viewSlice';

const PITCH_LIMIT = 1.5;

describe('viewSlice renderer', () => {
  it('starts on the raymarch with the galaxy overlay on', () => {
    expect(defaultViewSlice.renderer).toBe('raymarch');
    expect(defaultViewSlice.showGalaxies).toBe(true);
  });

  it('switches renderer without touching the galaxy overlay', () => {
    const next = viewSlice.reducer(defaultViewSlice, viewSlice.actions.setRenderer('pathTracer'));
    expect(next.renderer).toBe('pathTracer');
    expect(next.showGalaxies).toBe(true);
  });

  it('turns the galaxy overlay off without touching the renderer', () => {
    const next = viewSlice.reducer(defaultViewSlice, viewSlice.actions.setShowGalaxies(false));
    expect(next.showGalaxies).toBe(false);
    expect(next.renderer).toBe('raymarch');
  });
});

describe('viewSlice commitCameraPose', () => {
  it('clamps pitch to +/-PITCH_LIMIT when out of range', () => {
    const over = viewSlice.reducer(
      defaultViewSlice,
      viewSlice.actions.commitCameraPose({
        yaw: 0,
        pitch: PITCH_LIMIT + 1,
        distance: 10,
        targetMpc: [0, 0, 0],
      }),
    );
    expect(over.camera.pitch).toBe(PITCH_LIMIT);

    const under = viewSlice.reducer(
      defaultViewSlice,
      viewSlice.actions.commitCameraPose({
        yaw: 0,
        pitch: -PITCH_LIMIT - 1,
        distance: 10,
        targetMpc: [0, 0, 0],
      }),
    );
    expect(under.camera.pitch).toBe(-PITCH_LIMIT);
  });

  it('floors distance at 1 when the payload is below it', () => {
    const next = viewSlice.reducer(
      defaultViewSlice,
      viewSlice.actions.commitCameraPose({ yaw: 0, pitch: 0, distance: 0.1, targetMpc: [0, 0, 0] }),
    );
    expect(next.camera.distance).toBe(1);
  });
});

describe('viewSlice setDrawsPerSecond', () => {
  // frameNeedsRender divides by it, so 0 would stop step-driven redraws for good.
  it('clamps to 1..30 draws per second', () => {
    const draws = (value: number): number =>
      viewSlice.reducer(defaultViewSlice, viewSlice.actions.setDrawsPerSecond(value))
        .drawsPerSecond;
    expect(draws(0)).toBe(1);
    expect(draws(31)).toBe(30);
    expect(draws(12)).toBe(12);
  });
});
