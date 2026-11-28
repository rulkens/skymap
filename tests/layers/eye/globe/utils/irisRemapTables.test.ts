import { describe, expect, it } from 'vitest';
import { irisRemapTables } from '../../../../../src/layers/eye/globe/utils/irisRemapTables';
import { irisRestRadius } from '../../../../../src/layers/eye/globe/utils/irisRestRadius';
import { pupilRemap } from '../../../../../src/layers/eye/globe/utils/pupilRemap';
import {
  IRIS_PROFILE_BINS,
  IRIS_PROFILE_INNER_MM,
  IRIS_PROFILE_STEP_MM,
} from '../../../../../src/layers/eye/globe/data/irisProfile.constants';

const ROOT_MM = 6.652;
/** A measured profile whose height is a known line in rest radius: z = -4 + 0.1·(r0 - 2). */
const LINE = Float32Array.from(
  { length: IRIS_PROFILE_BINS },
  (_, i) => -4 + 0.1 * (IRIS_PROFILE_INNER_MM + i * IRIS_PROFILE_STEP_MM - 2),
);

describe('irisRemapTables', () => {
  it('runs its entries from the pupil to the root and reads the profile at their rest radii', () => {
    for (const pupil of [1.2, 2.01, 4]) {
      const remap = pupilRemap(pupil, ROOT_MM);
      const tables = irisRemapTables(LINE, remap);
      const stepMm = 1 / tables.entriesPerMm;
      expect(remap.pupilRadiusMm + (IRIS_PROFILE_BINS - 1) * stepMm).toBeCloseTo(ROOT_MM, 6);
      tables.restRadiusMm.forEach((rest, i) => {
        expect(rest).toBeCloseTo(irisRestRadius(pupil + i * stepMm, remap), 5);
        // The line is only measured out to 6.5 mm; past it the profile holds its last height.
        const measured = Math.min(rest, IRIS_PROFILE_INNER_MM + 15 * IRIS_PROFILE_STEP_MM);
        expect(tables.profileZ[i]).toBeCloseTo(-4 + 0.1 * (measured - 2), 5);
      });
    }
  });
});
