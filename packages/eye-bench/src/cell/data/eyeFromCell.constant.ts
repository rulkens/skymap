import type { AffineRows } from '../../../@types/cell/AffineRows';

/**
 * EYE_FROM_CELL — where the cone to ganglion cell chain sits in the eye: cell µm (the nucleus
 * centre at the origin, +y toward the vitreous) to eye mm, a rotation times 1/1000 plus the
 * nucleus's place 0.5 mm from the fovea, 67 µm under the inner surface. bakeGanglionChain.py
 * writes it as `eyeFromCell.matrixRowMajor` in ganglion-chain.json; a rebake that moves the chain
 * fails eyeFromCell.parity.test.ts until this copy follows.
 */
export const EYE_FROM_CELL: AffineRows = [
  [-0.000999816, 1.8882e-5, 3.258e-6, -0.503249521],
  [-4.3e-8, -0.000172272, 0.000985049, -0.009505106],
  [1.9161e-5, 0.000984868, 0.000172241, -23.087467471],
];
