import { describe, it, expect } from 'vitest';
import { buildFamousCloud } from '../../../tools/famous/buildFamous';
import {
  decodeGalaxyCatalog,
  encodeGalaxyCatalog,
} from '../../../src/layers/galaxyCatalog/records/data/galaxyCatalogFormat';
import type { FamousEntry } from '../../../tools/parsers/famousSeed';
import { C_KM_S } from '../../../packages/shared/src/utils/math/constants';

const entry: FamousEntry = {
  id: 'm31',
  names: ['M31'],
  ra: 10.6847,
  dec: 41.2687,
  distanceMpc: 0.77,
  diameterKpc: 46,
  type: 'Sb',
  description: '',
};

describe('buildFamousCloud — redshift column', () => {
  it('keeps an approaching galaxy negative through the .bin, and leaves position to the distance', () => {
    const cloud = buildFamousCloud([{ ...entry, velocityKmS: -290 }]);
    const decoded = decodeGalaxyCatalog(encodeGalaxyCatalog(cloud));
    expect(decoded.spectroscopicZ[0]).toBeCloseTo(-290 / C_KM_S, 9);
    expect(Math.hypot(...decoded.positions.slice(0, 3))).toBeCloseTo(0.77, 6);
  });

  it('writes no redshift, not zero, for a galaxy with no velocity', () => {
    expect(buildFamousCloud([entry]).spectroscopicZ[0]).toBeNaN();
  });
});
