import { describe, expect, it } from 'vitest';

import { eqToGal } from '../../../../tools/utils/math/eqToGal';
import { galToEq } from '../../../../tools/utils/math/galToEq';

describe('eqToGal', () => {
  it('undoes galToEq', () => {
    const v = [0.6, -0.48, 0.64] as const;
    eqToGal(galToEq(v)).forEach((c, a) => expect(c).toBeCloseTo(v[a]!, 5));
  });
});
