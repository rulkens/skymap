/**
 * Contract tests for the star photometry LUT: the quantizers saturate at the frozen
 * windows, endpoints that are a contract with the shipped bytes, so a drifted window would
 * corrupt every catalog silently.
 */
import { describe, it, expect } from 'vitest';
import {
  absMagToLutIndex,
  lutIndexToAbsMag,
  STAR_ABSMAG_STEP,
} from '../../../src/data/starCatalog/starPhotometryLut';

describe('LUT quantizers', () => {
  it('clamps out-of-range absolute magnitudes to the endpoints', () => {
    // Below STAR_ABSMAG_MIN (-6.0) saturates to index 0; above the
    // 24.32-mag span (ceiling +18.32) saturates to the top index 127.
    expect(absMagToLutIndex(-10)).toBe(0);
    expect(absMagToLutIndex(20)).toBe(127);
  });

  it('dequantizes magnitude indices to bin centres', () => {
    // A magnitude of 6.3 lands in index 64, whose centre is
    // -6.0 + 64.5 * 0.19 = 6.255 mag — within half a step of the input.
    const chosen = 6.3;
    const centre = lutIndexToAbsMag(absMagToLutIndex(chosen));
    expect(Math.abs(centre - chosen)).toBeLessThanOrEqual(STAR_ABSMAG_STEP / 2);
  });
});
