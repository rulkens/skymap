/**
 * Where the march writes τ = 0 (a ray that misses the dust box) the star term must leave flux and
 * tint bit for bit. `EXTINCTION_LUMA` is chosen for it: dyadic weights summing to exactly 1 in
 * any order. The port is f32 throughout (`Math.fround`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import { EXTINCTION_LUMA_NUMERATORS } from '../../../helpers/extinction/extinctionWgslPort';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/extinction.wesl'),
  'utf-8',
);
const f32 = Math.fround;

describe('lib/extinction.wesl star term', () => {
  it('mirrors the luma weights and the pc-per-Mpc factor', () => {
    const luma = /const\s+EXTINCTION_LUMA\s*=\s*vec3f\(([^)]*)\)\s*\/\s*65536\.0\s*;/.exec(SOURCE);
    expect(luma, 'EXTINCTION_LUMA not found').not.toBeNull();
    expect(luma![1]!.split(',').map(parseFloat)).toEqual([...EXTINCTION_LUMA_NUMERATORS]);
    const pcPerMpc = /const\s+EXTINCTION_PC_PER_MPC\s*:\s*f32\s*=\s*([0-9.]+)\s*;/.exec(SOURCE);
    expect(Math.abs(parseFloat(pcPerMpc![1]!) / SCALE_UNITS.MPC_TO_PC - 1)).toBeLessThan(1e-9);
  });

  it('sums the luma weights to exactly 1 in every order', () => {
    const [r, g, b] = EXTINCTION_LUMA_NUMERATORS.map((n) => f32(n / 65536));
    for (const [x, y, z] of [
      [r, g, b],
      [r, b, g],
      [g, b, r],
    ] as const) {
      expect(f32(f32(x! + y!) + z!)).toBe(1);
    }
  });
});
