import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { dereddenGaia } from '../../../tools/stars/dereddenGaia';
import { GAIA_EXTINCTION_PER_AV } from '../../../tools/stars/data/gaiaExtinctionPerAv';
import { dustColumnTau } from '../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../tools/volumes/dust/readDustBricks';
import { galToEq } from '../../../tools/utils/math/galToEq';
import { EXTINCTION_BUILD_RV } from '../../../src/data/rendering/extinctionBuildRv.constants';
import {
  DUST_FIXTURE_ID,
  writeDustBrickFixture,
} from '../../helpers/volumes/writeDustBrickFixture';

const dir = mkdtempSync(join(tmpdir(), 'deredden-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));

// The fixture cloud fills galactic x > 10 pc; stars are placed in the equatorial world frame.
describe('dereddenGaia', () => {
  it('brightens and blues a star behind the cloud by τ_V times the coefficients', () => {
    const tau = dustColumnTau(dust, [60.5, 0, 0]);
    expect(tau).toBeGreaterThan(1);
    const [g, bpRp] = dereddenGaia(dust, galToEq([60.5, 0, 0]), 12, 1.5);
    // The star sits mid-step: a whole-pc distance lets the frame round trip tip ceil() to one more step.
    expect(12 - g).toBeCloseTo(tau * GAIA_EXTINCTION_PER_AV.g, 3);
    expect(1.5 - bpRp).toBeCloseTo(tau * GAIA_EXTINCTION_PER_AV.bpRp, 3);
    expect((12 - g) / (1.5 - bpRp)).toBeCloseTo(
      GAIA_EXTINCTION_PER_AV.g / GAIA_EXTINCTION_PER_AV.bpRp,
      12,
    );
  });

  it('leaves a star in front of the cloud unchanged', () => {
    expect(dereddenGaia(dust, galToEq([5, 0, 0]), 12, 1.5)).toEqual([12, 1.5]);
  });

  it('uses coefficients tabulated at the build R_V', () => {
    expect(GAIA_EXTINCTION_PER_AV.rv).toBe(EXTINCTION_BUILD_RV);
  });
});
