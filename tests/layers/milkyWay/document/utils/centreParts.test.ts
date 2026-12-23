import { describe, expect, it } from 'vitest';
import { centreParts } from '../../../../../src/layers/milkyWay/document/utils/centreParts';
import { normaliseOutline } from '../../../../../src/layers/milkyWay/document/utils/normaliseOutline';

const round = { a: 0.2, b: 0.18, angle: 0 };
const long = { a: 0.4, b: 0.1, angle: 1 };

describe('centreParts', () => {
  it('names one outline by its shape, whichever axis is the longer', () => {
    expect(centreParts([round])).toEqual({ bulge: round });
    expect(centreParts([long])).toEqual({ bar: long });
    const across = { a: 0.1, b: 0.4, angle: 0 };
    expect(centreParts([across])).toEqual({ bar: across });
  });

  it('makes two outlines a bar and a bulge even when both are round', () => {
    const rounder = { a: 0.2, b: 0.2, angle: 0 };
    expect(centreParts([rounder, round])).toEqual({ bar: round, bulge: rounder });
  });

  it('turns an outline with its long side across', () => {
    const turned = normaliseOutline({ a: 0.1, b: 0.4, angle: 1 });
    expect(turned).toMatchObject({ a: 0.4, b: 0.1 });
    expect(turned.angle).toBeCloseTo(1 + Math.PI / 2);
  });
});
