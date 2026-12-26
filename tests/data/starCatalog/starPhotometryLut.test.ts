/**
 * Corrupt-data guard: an absMag outside the LUT window saturates to an endpoint index
 * instead of indexing past the table. App inputs are always bin centres, so only bad bytes reach it.
 */
import { describe, it, expect } from 'vitest';
import { absMagToLutIndex } from '../../../src/data/starCatalog/starPhotometryLut';

describe('LUT quantizers', () => {
  it('clamps out-of-range absolute magnitudes to the endpoints', () => {
    expect(absMagToLutIndex(-10)).toBe(0);
    expect(absMagToLutIndex(20)).toBe(127);
  });
});
