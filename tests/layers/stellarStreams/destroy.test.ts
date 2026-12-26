import { fake } from '../../helpers/fake';
import { describe, it, expect, vi } from 'vitest';

import { destroy } from '../../../src/layers/stellarStreams/destroy';
import type { StellarStreamsRuntime } from '../../../src/layers/stellarStreams/@types/StellarStreamsRuntime';

describe('stellarStreams destroy', () => {
  it('cancels the meta slot too, so a late meta never uploads ribbons after their buffer is gone', () => {
    const metaSlot = { cancel: vi.fn() };
    const runtime = fake<StellarStreamsRuntime>({
      slot: { cancel: vi.fn() },
      metaSlot,
      renderer: { resources: {} },
      ribbonPick: { resources: {} },
      hazeUpsample: { resources: {} },
    });

    destroy(runtime);
    expect(metaSlot.cancel).toHaveBeenCalled();
  });
});
