/** The chain must be gone at the fovea's arrival and whole up close: swapped edges would show it
 * from afar and hide it at the cell, and a camera measured from another point than the chain's
 * origin would shift the band. */
import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { EYE_FROM_CELL } from '../../../../src/cell/data/eyeFromCell.constant';
import { chainRevealOf } from '../../../../src/cell/utils/chainRevealOf';

const nucleus = EYE_FROM_CELL.map((row) => row[3]) as Vec3;
const at = (distanceMm: number): Vec3 => [nucleus[0], nucleus[1], nucleus[2] + distanceMm];

it('is 0 at and past the 2.8 mm arrival, 1 within 2 mm, halfway between', () => {
  expect(chainRevealOf(at(2.8))).toBe(0);
  expect(chainRevealOf(at(13))).toBe(0);
  expect(chainRevealOf(at(2))).toBe(1);
  expect(chainRevealOf(at(0.03))).toBe(1);
  expect(chainRevealOf(at(2.4))).toBeCloseTo(0.5, 6);
});
