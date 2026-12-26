import { describe, expect, it } from 'vitest';

import { dustExtinctionRgb } from '../../../src/utils/rendering/dustExtinctionRgb';
import { extinctionInputOf } from '../../../src/utils/rendering/extinctionInputOf';

describe('extinctionInputOf', () => {
  it('is null where the dust wrote no row, so the draw takes its plain pipeline', () => {
    expect(extinctionInputOf(null, { rv: 3.1, redness: 1 })).toBeNull();
  });

  it('carries the row and, at redness 1, the unstretched CCM89 coefficients', () => {
    const row = {} as GPUTextureView;
    expect(extinctionInputOf(row, { rv: 3.1, redness: 1 })).toEqual({
      row,
      kRgb: dustExtinctionRgb(3.1),
    });
  });
});
