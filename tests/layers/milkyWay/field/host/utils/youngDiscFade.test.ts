import { describe, expect, it } from 'vitest';

import { youngDiscFade } from '../../../../../../src/layers/milkyWay/field/host/utils/youngDiscFade';

const R = 10;
const BAND = { gone: 0.06, full: 0.17 };

describe('youngDiscFade', () => {
  it('is 0 in the band, 1 beyond it, and 1 beside the disc in its plane', () => {
    expect(youngDiscFade([3, 0, 4], R, BAND)).toBe(0);
    expect(youngDiscFade([3, -0.5, 4], R, BAND)).toBe(0);
    expect(youngDiscFade([3, 2, 4], R, BAND)).toBe(1);
    expect(youngDiscFade([3, -2, 4], R, BAND)).toBe(1);
    // In the plane but past the rim: the slab has an edge, the plane does not.
    expect(youngDiscFade([0, 0, 12], R, BAND)).toBe(1);
    expect(youngDiscFade([0, 0, 10.5], R, BAND)).toBe(0);
    const inBand = youngDiscFade([3, 1.1, 4], R, BAND);
    expect(inBand).toBeGreaterThan(0);
    expect(inBand).toBeLessThan(1);
  });

  it('steps at `gone` when the band is dragged inside out', () => {
    const crossed = { gone: 0.2, full: 0.1 };
    expect(youngDiscFade([0, 1.5, 0], R, crossed)).toBe(0);
    expect(youngDiscFade([0, 2.5, 0], R, crossed)).toBe(1);
  });
});
