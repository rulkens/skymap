import { describe, expect, it } from 'vitest';

import { DEPOSITION_PROFILE } from '../../../../../src/layers/aurora/curtains/data/depositionProfile.constants';
import { heightProfileTexels } from '../../../../../src/layers/aurora/curtains/utils/heightProfileTexels';

const HALF_FLOAT_ONE = 0x3c00;

describe('heightProfileTexels', () => {
  // The march reads r as the green line's height profile and g as the red line's: swapped, the
  // red glow lands at 100 km and the curtains at 230 km, with nothing else to notice it.
  it('puts the deposition in r and the red line in g', () => {
    const texels = heightProfileTexels();
    const heightKm = (index: number): number =>
      DEPOSITION_PROFILE.bottomKm +
      (index / (DEPOSITION_PROFILE.values.length - 1)) *
        (DEPOSITION_PROFILE.topKm - DEPOSITION_PROFILE.bottomKm);
    const peakKm = (channel: 0 | 1): number =>
      heightKm(
        Array.from({ length: texels.length / 2 }, (_, i) => texels[i * 2 + channel]!).indexOf(
          HALF_FLOAT_ONE,
        ),
      );
    expect(peakKm(0)).toBeLessThan(130);
    expect(peakKm(1)).toBeGreaterThan(200);
  });
});
