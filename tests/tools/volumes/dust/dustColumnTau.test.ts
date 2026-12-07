import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { dustColumnTau } from '../../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../../tools/volumes/dust/readDustBricks';
import {
  DUST_FIXTURE_CLOUD_FROM_PC as FROM,
  DUST_FIXTURE_ID,
  DUST_FIXTURE_RHO as RHO,
  writeDustBrickFixture,
} from '../../../helpers/volumes/writeDustBrickFixture';

const dir = mkdtempSync(join(tmpdir(), 'dust-bricks-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));

// τ_V = ∫ρ · 2.8 ds over pc. Trilinear reads ramp the codes over the 2 pc between the voxel centres
// either side of the cloud's face; cubed after filtering, that ramp holds ρ/2 pc, not the linear
// ρ pc. Precision 2: the 1 pc midpoint rule misses the ramp's integral by 2e-3.
const tauTo = (pc: number) => 2.8 * RHO * (pc - FROM - 0.5);

describe('dustColumnTau', () => {
  it('integrates a known column: 50 pc of uniform cloud', () => {
    expect(dustColumnTau(dust, [60, 0, 0])).toBeCloseTo(tauTo(60), 2);
  });

  it("is zero inside the Sun's empty hole, through the all-zero brick too", () => {
    expect(dustColumnTau(dust, [5, 3, -2])).toBe(0);
    expect(dustColumnTau(dust, [-90, 30, 20])).toBe(0);
  });

  it('stops at the box exit for a point past it, on whichever face the ray leaves by', () => {
    expect(dustColumnTau(dust, [5000, 0, 0])).toBeCloseTo(tauTo(96), 2);
    // Along (1, 1, 0) the ray leaves through y = 48, at x = 48.
    expect(dustColumnTau(dust, [3000, 3000, 0])).toBeCloseTo(tauTo(48) * Math.SQRT2, 2);
  });
});
