import { describe, expect, it } from 'vitest';

import { blackHoleLensingLutTexels } from '../../../../../src/layers/blackHoles/lensing/utils/blackHoleLensingLutTexels';
import { CAPTURE_SENTINEL_RAD } from '../../../../../src/layers/blackHoles/lensing/data/blackHoleLensingLut.constants';

describe('blackHoleLensingLutTexels', () => {
  it('turns captured (Infinity) samples into the finite sentinel and leaves the rest alone', () => {
    const texels = blackHoleLensingLutTexels({
      samples: new Float32Array([Infinity, 0.5, 2]),
      minImpactParamRs: 1,
      maxImpactParamRs: 2,
    });
    expect(Array.from(texels)).toEqual([CAPTURE_SENTINEL_RAD, 0.5, 2]);
  });
});
