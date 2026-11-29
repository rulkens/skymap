import type { AffineRows } from '../../../@types/cell/AffineRows';

/**
 * EYE_FROM_CELL — where the cone to ganglion cell chain sits in the eye: cell µm (the nucleus
 * centre at the origin, +y toward the vitreous) to eye mm, a rotation times 1/1000 plus the
 * nucleus's place 0.5 mm from the fovea, 67 µm under the inner surface. bakeGanglionChain.py
 * writes it as `eyeFromCell.matrixRowMajor` in ganglion-chain.json; a rebake that moves the chain
 * fails eyeFromCell.parity.test.ts until this copy follows.
 */
export const EYE_FROM_CELL: AffineRows = [
  [-0.000999804, 1.9485e-5, 3.539e-6, -0.503542839],
  [1.24e-7, -0.000172525, 0.000985005, -0.009564233],
  [1.9804e-5, 0.000984812, 0.000172489, -23.08734732],
];
