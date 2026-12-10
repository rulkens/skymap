import { describe, expect, it, vi } from 'vitest';
import { propagateRunCount } from '../../../src/sim/propagateRunCount';

describe('propagateRunCount', () => {
  it('keeps whole 100,000-row slices', () => {
    expect(propagateRunCount(10_324_901)).toBe(10_300_000);
    expect(propagateRunCount(200_000)).toBe(200_000);
  });

  it('runs every item, and no row past them, with the truncation quirk off', async () => {
    // The sort copies [nData, rows) of each lane, so a count past the items overruns the lane.
    vi.resetModules();
    vi.doMock('../../../src/sim/quirkDispatchTruncation.constant', () => ({
      QUIRK_DISPATCH_TRUNCATION: false,
    }));
    const { propagateRunCount: untruncated } = await import('../../../src/sim/propagateRunCount');
    expect(untruncated(10_324_901)).toBe(10_324_901);
    vi.doUnmock('../../../src/sim/quirkDispatchTruncation.constant');
  });
});
