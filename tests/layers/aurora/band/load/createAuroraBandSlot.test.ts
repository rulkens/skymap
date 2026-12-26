import { describe, expect, it, vi } from 'vitest';
import type { AuroraBand } from '../../../../../src/layers/aurora/band/@types/AuroraBand';
import { BAND_BAKE_DEFAULTS } from '../../../../../src/layers/aurora/band/data/bandBakeParams.constants';
import { createAuroraBandSlot } from '../../../../../src/layers/aurora/band/load/createAuroraBandSlot';

/** A slot whose bakes never finish on their own, only by being aborted. */
function stuckSlot() {
  const signals: AbortSignal[] = [];
  const slot = createAuroraBandSlot(
    (_seed, signal) =>
      new Promise<AuroraBand>((_resolve, reject) => {
        signals.push(signal);
        signal.addEventListener('abort', () => reject(signal.reason));
      }),
    { current: null },
  );
  return { slot, signals };
}

describe('the aurora band slot', () => {
  it('aborts the bake in flight when a newer request or a release supersedes it', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const { slot, signals } = stuckSlot();

    void slot.load(BAND_BAKE_DEFAULTS);
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    void slot.load({ ...BAND_BAKE_DEFAULTS, seed: BAND_BAKE_DEFAULTS.seed + 1 });
    expect(signals[0]!.aborted).toBe(true);

    await vi.waitFor(() => expect(signals).toHaveLength(2));
    slot.release();
    expect(signals[1]!.aborted).toBe(true);
    vi.restoreAllMocks();
  });
});
