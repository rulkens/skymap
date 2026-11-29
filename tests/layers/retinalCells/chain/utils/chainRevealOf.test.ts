/** The chain must be gone at the fovea's arrival and whole up close, and the chromatin gone while
 * the nucleus is a body seen whole and in by the time it fills the view: swapped edges would show
 * either from afar and hide it close up, and a camera measured from another point than the chain's
 * origin would shift the band. */
import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { CELLS_FADE_BAND_MM } from '../../../../../src/layers/retinalCells/chain/data/cellsFadeBandMm.constant';
import { EYE_FROM_CELL } from '../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { chainRevealOf } from '../../../../../src/layers/retinalCells/chain/utils/chainRevealOf';
import { CHROMATIN_FADE_BAND_MM } from '../../../../../src/layers/retinalCells/chromatin/data/chromatinFadeBandMm.constant';

const nucleus = EYE_FROM_CELL.map((row) => row[3]) as Vec3;
const at = (distanceMm: number): Vec3 => [nucleus[0], nucleus[1], nucleus[2] + distanceMm];

it('shows the chain none at and past the 2.8 mm arrival, whole within 2 mm, half between', () => {
  const chain = (distanceMm: number) => chainRevealOf(CELLS_FADE_BAND_MM, at(distanceMm));
  expect(chain(2.8)).toBe(0);
  expect(chain(13)).toBe(0);
  expect(chain(2)).toBe(1);
  expect(chain(0.03)).toBe(1);
  expect(chain(2.4)).toBeCloseTo(0.5, 6);
});

it('shows the chromatin none from 40 µm off the nucleus, whole within 20 µm', () => {
  const chromatin = (distanceMm: number) => chainRevealOf(CHROMATIN_FADE_BAND_MM, at(distanceMm));
  expect(chromatin(0.04)).toBe(0);
  expect(chromatin(0.5)).toBe(0);
  expect(chromatin(0.02)).toBe(1);
  expect(chromatin(0.001)).toBe(1);
  expect(chromatin(0.03)).toBeCloseTo(0.5, 6);
});
