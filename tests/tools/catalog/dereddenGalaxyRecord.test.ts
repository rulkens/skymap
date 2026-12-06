import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { dereddenGalaxyRecord } from '../../../tools/catalog/dereddenGalaxyRecord';
import { readDustBricks } from '../../../tools/volumes/dust/readDustBricks';
import { tullyDiameterKpc } from '../../../tools/utils/math/tullyDiameterKpc';
import { EXTINCTION_BUILD_RV } from '../../../src/data/rendering/extinctionBuildRv';
import {
  DUST_FIXTURE_CLOUD_FROM_PC,
  DUST_FIXTURE_ID,
  DUST_FIXTURE_RHO,
  writeDustBrickFixture,
} from '../../helpers/volumes/writeDustBrickFixture';
import type { ParsedRecord } from '../../../tools/parsers/common';

const dir = mkdtempSync(join(tmpdir(), 'dust-deredden-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));

// Toward the Galactic Centre (galactic +x) the ray crosses the fixture cloud from 10 pc to the
// box's +x face at 96 pc. Coefficients: SF11 Table 6, R_V 3.1, over its Landolt V (2.742).
const TAU = 2.8 * DUST_FIXTURE_RHO * (96 - DUST_FIXTURE_CLOUD_FROM_PC);
const GC = { ra: 266.4051, dec: -28.9362 };

function record(source: ParsedRecord['source'], mags: number[], diameterKpc: number | null) {
  const [magU, magG, magR, magI, magZ] = mags as [number, number, number, number, number];
  return {
    source,
    objID: 1n,
    ...GC,
    z: 0.02,
    spectroscopicZ: 0.02,
    magU,
    magG,
    magR,
    magI,
    magZ,
    axisRatio: null,
    positionAngleDeg: null,
    diameterKpc,
    classByte: 0,
    parentSurveyByte: 0,
  } satisfies ParsedRecord;
}

describe('dereddenGalaxyRecord', () => {
  it('the table is the R_V the extinction contract builds at', () => {
    expect(EXTINCTION_BUILD_RV).toBe(3.1);
  });

  it('an SDSS galaxy behind the cloud loses τ · A_band/A_V in each of ugriz', () => {
    const out = dereddenGalaxyRecord(record('sdss', [19, 18, 17, 16.5, 16], 12), dust);
    const perAv = [4.239, 3.303, 2.285, 1.698, 1.263].map((a) => a / 2.742);
    [out.magU, out.magG, out.magR, out.magI, out.magZ].forEach((mag, b) => {
      expect(mag).toBeCloseTo([19, 18, 17, 16.5, 16][b]! - TAU * perAv[b]!, 3);
    });
    expect(out.diameterKpc).toBe(12);
  });

  it('a GLADE galaxy loses it in B, J, H, K, and its Tully size follows the dereddened B', () => {
    const out = dereddenGalaxyRecord(record('glade', [NaN, 15, 13, 12.5, 12], 20), dust);
    const perAv = [3.626, 0.709, 0.449, 0.302].map((a) => a / 2.742);
    [out.magG, out.magR, out.magI, out.magZ].forEach((mag, b) => {
      expect(mag).toBeCloseTo([15, 13, 12.5, 12][b]! - TAU * perAv[b]!, 3);
    });
    expect(out.magU).toBeNaN();
    expect(out.diameterKpc).toBe(tullyDiameterKpc(out.magG, 0.02));
    expect(out.diameterKpc!).toBeGreaterThan(tullyDiameterKpc(15, 0.02)!);
  });

  it('a Milliquas object loses it in photographic B and R (Landolt B, R) and nowhere else', () => {
    const out = dereddenGalaxyRecord(record('milliquas', [NaN, 18, 17.5, NaN, NaN], null), dust);
    expect(out.magG).toBeCloseTo(18 - (TAU * 3.626) / 2.742, 3);
    expect(out.magR).toBeCloseTo(17.5 - (TAU * 2.169) / 2.742, 3);
    [out.magU, out.magI, out.magZ].forEach((mag) => expect(mag).toBeNaN());
    expect(out.diameterKpc).toBeNull();
  });

  it('leaves 2MRS (already corrected) and DESI (dereddened fluxes) as published', () => {
    const twoMrs = record('2mrs', [NaN, NaN, NaN, NaN, 10], 30);
    expect(dereddenGalaxyRecord(twoMrs, dust)).toBe(twoMrs);
    const desi = record('desiDeep', [19, 18, 17, 16.5, 16], 30);
    expect(dereddenGalaxyRecord(desi, dust)).toBe(desi);
  });
});
