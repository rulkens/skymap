/** A label hides with its sub-layer and with the half of the eye the cut removes. */
import { describe, expect, it } from 'vitest';
import { isPartShown } from '../../../src/anatomy/utils/isPartShown';

const ALL = { muscles: true, retina: true } as never;
const NO_MUSCLES = { muscles: false, retina: true } as never;

describe('isPartShown', () => {
  it('follows the sub-layer flag', () => {
    expect(isPartShown({ subLayers: ALL }, 'muscles', [1, 2, 3])).toBe(true);
    expect(isPartShown({ subLayers: NO_MUSCLES }, 'muscles', [1, 2, 3])).toBe(false);
  });

  it('treats an all-zero plane as no cut', () => {
    expect(isPartShown({ subLayers: ALL, clipPlane: [0, 0, 0, 0] }, 'retina', [5, 5, -20])).toBe(
      true,
    );
  });

  it('hides an anchor in the removed half (dot > offset) and keeps the other', () => {
    const cut = { subLayers: ALL, clipPlane: [1, 0, 0, -12] as const };
    expect(isPartShown(cut, 'retina', [-14, 0, 0])).toBe(true);
    expect(isPartShown(cut, 'retina', [-10, 0, 0])).toBe(false);
  });
});
