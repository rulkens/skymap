import type { AffineRows } from '../../../@types/cell/AffineRows';

/**
 * EYE_FROM_CELL — where the cone to ganglion cell chain sits in the eye: cell µm (the nucleus
 * centre at the origin, +y toward the vitreous) to eye mm, a rotation times 1/1000 plus the
 * nucleus's place 0.5 mm from the fovea, 67 µm under the inner surface. bakeGanglionChain.py
 * writes it as `eyeFromCell.matrixRowMajor` in ganglion-chain.json; a rebake that moves the chain
 * fails eyeFromCell.parity.test.ts until this copy follows.
 */
export const EYE_FROM_CELL: AffineRows = [
  [-0.00099979, 2.014e-5, 3.825e-6, -0.503685785],
  [2.89e-7, -0.00017271, 0.000984973, -0.009595702],
  [2.0498e-5, 0.000984767, 0.000172667, -23.087264982],
];
