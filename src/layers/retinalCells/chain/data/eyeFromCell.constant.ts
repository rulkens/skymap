import type { AffineRows } from '../@types/AffineRows';
import placement from './chainPlacement.json';

/**
 * EYE_FROM_CELL — where the cone to ganglion cell chain sits in the eye: cell µm (the nucleus
 * centre at the origin, +y toward the vitreous) to eye mm, a rotation times 1/1000 plus the
 * nucleus's place near the fovea. The cell pipeline generates it (`chainPlacement.json`, from the
 * bake's `eyeFromCell.matrixRowMajor`, published by scripts/cells/useCandidate.py); a rebake that
 * moves the chain fails eyeFromCell.parity.test.ts until the candidate is published again.
 */
export const EYE_FROM_CELL = placement.eyeFromCell as unknown as AffineRows;
