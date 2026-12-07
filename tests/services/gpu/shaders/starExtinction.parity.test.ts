/**
 * With the dust off the star shaders bind a τ = 0 placeholder and still run the extinction term,
 * so that term must leave today's flux and tint bit for bit. `EXTINCTION_LUMA` is chosen for it:
 * dyadic weights summing to exactly 1 in any order. The port is f32 throughout (`Math.fround`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { dustExtinctionRgb } from '../../../../src/utils/rendering/dustExtinctionRgb';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import {
  EXTINCTION_LUMA_NUMERATORS,
  extinctionDimOfTau,
} from '../../../helpers/extinction/extinctionWgslPort';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/extinction.wesl'),
  'utf-8',
);
const f32 = Math.fround;

// starCatalog/vertex.wesl's dequant + inverse-square flux (D_REF_MPC = 1e-5, MIN_D2 = 1e-14).
function fluxApp(absMagIdx: number, subtreeStarCount: number, distSqMpc2: number): number {
  const absMag = f32(-6 + f32(f32(absMagIdx + 0.5) * f32(0.19)));
  const flux = f32(f32(Math.pow(10, f32(-0.4 * absMag))) * subtreeStarCount);
  const atten = f32(f32(f32(1e-5) * f32(1e-5)) / Math.max(distSqMpc2, f32(1e-14)));
  return f32(flux * atten);
}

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

  it.each([3.1, 5])('keeps the flux and tint bit for bit at τ = 0 (R_V %s)', (rv) => {
    const [tr, tg, tb, luma] = extinctionDimOfTau(0, dustExtinctionRgb(rv));
    expect([tr, tg, tb, luma]).toEqual([1, 1, 1, 1]);
    for (let absMagIdx = 0; absMagIdx < 128; absMagIdx += 7) {
      for (const count of [1, 3, 4096]) {
        for (const distSq of [1e-16, 1e-12, 4e-8, 1e-4]) {
          const today = fluxApp(absMagIdx, count, distSq);
          expect(f32(today * luma)).toBe(today);
        }
      }
    }
  });
});
