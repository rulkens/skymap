/**
 * The baked law is what the Milky Way field and the Edenhofer stars both draw with, so its
 * numbers are pinned: a change here moves both looks. They sit within 0.3 % of CCM89's full
 * a(x) + b(x)/R_V polynomial at 611/549/464 nm (0.8887, 1, 1.2379 at R_V 3.1).
 */
import { describe, expect, it } from 'vitest';

import { dustExtinctionRgb } from '../../../src/utils/rendering/dustExtinctionRgb';

describe('dustExtinctionRgb', () => {
  it('keeps the baked k_rgb at R_V 3.1', () => {
    const k = dustExtinctionRgb(3.1);
    [0.88708, 1.00065, 1.23475].forEach((expected, i) => expect(k[i]).toBeCloseTo(expected, 5));
  });
});
