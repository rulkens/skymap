// The PERFORMANCE copy payload used to be hand-listed; it is now derived from
// PERF_SLIDER_GROUPS. Pinning the exact knob set catches a row dropped from
// (or mis-bagged in) the table, which would silently shrink what gets copied.
import { describe, expect, it } from 'vitest';
import { createGalaxyStore } from '../../../../../../tools/galaxy-renderer/src/state/createStore';
import { PERF_SLIDER_GROUPS } from '../../../../../../tools/galaxy-renderer/src/data/perfSliderGroups';
import { perfCopyPayload } from '../../../../../../tools/galaxy-renderer/src/ui/PerfSection/utils/perfCopyPayload';

describe('perfCopyPayload', () => {
  it('carries every PERFORMANCE knob, grouped by bag', () => {
    const { lod, render } = createGalaxyStore().getState();

    expect(perfCopyPayload(PERF_SLIDER_GROUPS, lod, render)).toEqual({
      lod: { lodApparent: lod.lodApparent },
      render: {
        aggregateDivisor: render.aggregateDivisor,
        fieldDivisor: render.fieldDivisor,
        dustDivisor: render.dustDivisor,
        extrasDivisor: render.extrasDivisor,
        shellsDivisor: render.shellsDivisor,
        digDivisor: render.digDivisor,
        youngDivisor: render.youngDivisor,
        hiiNearFadeStart: render.hiiNearFadeStart,
        hiiNearFadeEnd: render.hiiNearFadeEnd,
        cutFloor: render.cutFloor,
      },
    });
  });
});
