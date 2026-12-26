import { describe, expect, it } from 'vitest';
import { frameNeedsRender } from '../../../../../src/ui/Viewport/utils/frameNeedsRender';

const BASE = {
  dirty: false,
  stepLanded: false,
  drawsPerSecond: 2,
  lastDrawMs: 0,
  pathTracerOn: false,
  pathTracerSampleCount: 0,
  pathTracerSampleCap: 10,
  holdUntilMs: 0,
  nowMs: 1000,
};

describe('frameNeedsRender', () => {
  it('is false when every term is quiet', () => {
    expect(frameNeedsRender(BASE)).toBe(false);
  });

  it('renders on a dirty flag alone', () => {
    expect(frameNeedsRender({ ...BASE, dirty: true })).toBe(true);
  });

  it('holds a landed step until 1000 / drawsPerSecond ms after the last draw', () => {
    const landed = { ...BASE, stepLanded: true, drawsPerSecond: 2, lastDrawMs: 500 };
    expect(frameNeedsRender({ ...landed, nowMs: 999 })).toBe(false);
    expect(frameNeedsRender({ ...landed, nowMs: 1000 })).toBe(true);
  });

  it('goes idle once the path tracer reaches its sample cap', () => {
    expect(frameNeedsRender({ ...BASE, pathTracerOn: true, pathTracerSampleCount: 10 })).toBe(
      false,
    );
  });

  // CAPSLIDER: the cap is a live setting now, not a constant — raising/lowering it
  // must take effect on the SAME accumulated count, with no reset in between.
  it('raising the cap while capped wakes the loop, without resetting the count', () => {
    expect(
      frameNeedsRender({
        ...BASE,
        pathTracerOn: true,
        pathTracerSampleCount: 10,
        pathTracerSampleCap: 20,
      }),
    ).toBe(true);
  });

  it('renders right up to the hold deadline', () => {
    expect(frameNeedsRender({ ...BASE, holdUntilMs: 1001, nowMs: 1000 })).toBe(true);
  });

  it('is idle exactly at the hold deadline', () => {
    expect(frameNeedsRender({ ...BASE, holdUntilMs: 1000, nowMs: 1000 })).toBe(false);
  });
});
