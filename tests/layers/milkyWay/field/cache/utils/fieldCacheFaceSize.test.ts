import { describe, expect, it } from 'vitest';

import type { FieldView } from '../../../../../../src/layers/milkyWay/field/@types/FieldView';
import { fieldCacheFaceSize } from '../../../../../../src/layers/milkyWay/field/cache/utils/fieldCacheFaceSize';

const viewAt = (fovDeg: number): FieldView => {
  const t = Math.tan((fovDeg * Math.PI) / 360);
  return {
    eye: [0, 0, 0],
    right: [1, 0, 0],
    up: [0, 1, 0],
    fwd: [0, 0, -1],
    frustum: { tanLeft: -t, tanRight: t, tanDown: -t, tanUp: t },
  };
};

describe('fieldCacheFaceSize', () => {
  it('matches the live texel angle', () => {
    expect(fieldCacheFaceSize(300, [viewAt(45)])).toBe(725);
    expect(fieldCacheFaceSize(300, [viewAt(60)])).toBe(520);
  });

  it('follows the narrowest view', () => {
    expect(fieldCacheFaceSize(300, [viewAt(60), viewAt(45)])).toBe(725);
  });

  it('is null over the cap', () => {
    expect(fieldCacheFaceSize(300, [viewAt(20)])).toBeNull();
  });
});
