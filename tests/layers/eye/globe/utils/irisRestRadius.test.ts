import { describe, expect, it } from 'vitest';
import { irisRestRadius } from '../../../../../src/layers/eye/globe/utils/irisRestRadius';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import { PUPIL_RADIUS_MAX_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusMaxMm.constant';
import { PUPIL_RADIUS_MIN_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusMinMm.constant';
import { PUPIL_RADIUS_REST_MM } from '../../../../../src/layers/eye/globe/data/pupilRadiusRestMm.constant';

/** whole-eye-de98.glb's iris root. */
const ROOT_MM = 6.652;
const PUPILS = Array.from({ length: 31 }, (_, i) => PUPIL_RADIUS_MIN_MM + i * 0.1);
const radiiFrom = (pupil: number): number[] =>
  Array.from({ length: 400 }, (_, i) => pupil + ((ROOT_MM - pupil) * i) / 399);

describe('irisRestRadius', () => {
  it('maps every pupil in range monotonically, the pupil to the rest pupil, the root to itself', () => {
    expect(PUPILS.at(-1)).toBeCloseTo(PUPIL_RADIUS_MAX_MM, 9);
    for (const pupil of PUPILS) {
      const remap = pupilRemap(pupil, ROOT_MM);
      const rest = radiiFrom(pupil).map((r) => irisRestRadius(r, remap));
      expect(rest[0]).toBeCloseTo(PUPIL_RADIUS_REST_MM, 9);
      expect(rest.at(-1)).toBeCloseTo(ROOT_MM, 9);
      for (let i = 1; i < rest.length; i++) expect(rest[i]!).toBeGreaterThan(rest[i - 1]!);
    }
  });

  it('remaps nothing at the rest pupil', () => {
    const remap = pupilRemap(PUPIL_RADIUS_REST_MM, ROOT_MM);
    for (const r of radiiFrom(PUPIL_RADIUS_REST_MM)) {
      expect(irisRestRadius(r, remap)).toBe(r);
    }
  });

  it('reads radii inside the pupil as the pupil’s own, never a negative root', () => {
    const remap = pupilRemap(4, ROOT_MM);
    expect(irisRestRadius(0.5, remap)).toBeCloseTo(PUPIL_RADIUS_REST_MM, 9);
  });
});
