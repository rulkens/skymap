import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { dereddenHipparcos } from '../../../tools/stars/dereddenHipparcos';
import { HIPPARCOS_EXTINCTION_PER_AV as K } from '../../../tools/stars/data/hipparcosExtinctionPerAv';
import { dustColumnTau } from '../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../tools/volumes/dust/readDustBricks';
import { galToEq } from '../../../tools/utils/math/galToEq';
import { EXTINCTION_BUILD_RV } from '../../../src/data/rendering/extinctionBuildRv.constants';
import {
  DUST_FIXTURE_ID,
  writeDustBrickFixture,
} from '../../helpers/volumes/writeDustBrickFixture';

const dir = mkdtempSync(join(tmpdir(), 'deredden-hip-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));

// The fixture cloud fills galactic x > 10 pc; stars are placed in the equatorial world frame.
describe('dereddenHipparcos', () => {
  it('brightens Hp by τ_V·k_Hp and blues B−V by τ_V/R_V behind the cloud', () => {
    const tau = dustColumnTau(dust, [60.5, 0, 0]);
    expect(tau).toBeGreaterThan(1);
    const [hp, bv] = dereddenHipparcos(dust, galToEq([60.5, 0, 0]), 3, 1.2);
    // The star sits mid-step: a whole-pc distance lets the frame round trip tip ceil() to one more step.
    expect(3 - hp).toBeCloseTo(tau * K.hp, 3);
    expect(1.2 - bv).toBeCloseTo(tau / EXTINCTION_BUILD_RV, 3);
    expect((3 - hp) / (1.2 - bv)).toBeCloseTo(K.hp * EXTINCTION_BUILD_RV, 12);
  });

  it('leaves a star in front of the cloud unchanged', () => {
    expect(dereddenHipparcos(dust, galToEq([5, 0, 0]), 3, 1.2)).toEqual([3, 1.2]);
  });

  it('uses a coefficient derived at the build R_V', () => {
    expect(K.rv).toBe(EXTINCTION_BUILD_RV);
  });
});
