import { describe, expect, it } from 'vitest';

import { FIELD_CALIBRATION } from '../../../../../../src/layers/milkyWay/field/data/fieldCalibration';
import { fieldCacheFaceRender } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldCacheFaceRender';

const RENDER = { ...FIELD_CALIBRATION.render, cutFloor: 1e-4, galaxyWeight: 0.5 };

describe('fieldCacheFaceRender', () => {
  // `splatCutSq` cuts a component where peak * exp(-q / 2) meets the floor, so
  // a face drawn at gain 1 and shown at `gain` cuts at `faceFloor * gain` in
  // shown units. Above the direct floor, light a direct pass draws is missing.
  it('never cuts above the floor a direct pass has at the shown gain, nor an octave under it', () => {
    for (let step = 0; step <= 400; step++) {
      const gain = 10 ** (-3 + (6 * step) / 400);
      const shownFloor = fieldCacheFaceRender(RENDER, gain)!.cutFloor * gain;
      expect(shownFloor).toBeLessThanOrEqual(RENDER.cutFloor * (1 + 1e-12));
      expect(shownFloor).toBeGreaterThan(RENDER.cutFloor / 2);
    }
  });

  // The lane is part of the cache key: a fade inside one octave must not rebuild the cubes.
  it('packs one floor per octave of gain, at weight 1', () => {
    const low = fieldCacheFaceRender(RENDER, 0.51)!;
    expect(low).toEqual(fieldCacheFaceRender(RENDER, 1));
    expect(low.cutFloor).not.toBe(fieldCacheFaceRender(RENDER, 1.01)!.cutFloor);
    expect(low.galaxyWeight).toBe(1);
  });

  it('declines a gain that shows nothing', () => {
    expect(fieldCacheFaceRender(RENDER, 0)).toBeNull();
    expect(fieldCacheFaceRender(RENDER, Number.NaN)).toBeNull();
  });
});
