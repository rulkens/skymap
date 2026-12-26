import { describe, expect, it } from 'vitest';

import { asymmetricGaussian } from '../../../../../src/layers/aurora/curtains/utils/asymmetricGaussian';

describe('asymmetricGaussian', () => {
  // The colour matching fit gives each lobe two widths; swapping them shifts every line's colour.
  it('takes the first width below the centre and the second above it', () => {
    expect(asymmetricGaussian(490, 500, 10, 40)).toBeCloseTo(Math.exp(-0.5), 10);
    expect(asymmetricGaussian(540, 500, 10, 40)).toBeCloseTo(Math.exp(-0.5), 10);
    expect(asymmetricGaussian(500, 500, 10, 40)).toBe(1);
  });
});
