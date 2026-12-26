import { describe, expect, it } from 'vitest';

import { weslF32Constant } from './weslF32Constant';

const SOURCE = `
const COUNT: u32 = 7u;
const MY_KNEE: f32 = 1.0;
const KNEE: f32 = 8.0;
const  LOOSE :f32=0.5 ;
const FAR: f32 = 1.0e30;
const NEAR: f32 = -2.5e-4;
const SUFFIXED: f32 = 12.0f;
fn inside() -> f32 {
  const LOCAL: f32 = 3.0;
  return LOCAL;
}
`;

describe('weslF32Constant', () => {
  it('reads a declaration whatever its spacing, exponent, sign, f suffix or scope', () => {
    expect(weslF32Constant(SOURCE, 'LOOSE')).toBe(0.5);
    expect(weslF32Constant(SOURCE, 'FAR')).toBe(1e30);
    expect(weslF32Constant(SOURCE, 'NEAR')).toBe(-2.5e-4);
    expect(weslF32Constant(SOURCE, 'SUFFIXED')).toBe(12);
    expect(weslF32Constant(SOURCE, 'LOCAL')).toBe(3);
  });

  it('matches the whole name, not the tail of a longer one', () => {
    expect(weslF32Constant(SOURCE, 'KNEE')).toBe(8);
  });

  it('throws, naming the constant, when no f32 of that name is declared', () => {
    expect(() => weslF32Constant(SOURCE, 'MISSING')).toThrow(/MISSING/);
    expect(() => weslF32Constant(SOURCE, 'COUNT')).toThrow(/COUNT/);
  });
});
