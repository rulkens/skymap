import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

/**
 * GANGLION_PIVOT_CELL_UM — where the ganglion and fovea turntables pivot, cell µm (the frame of
 * ganglion-chain.glb, origin the nucleus's volume centroid): a quarter of the way in from the
 * envelope (the `ganglionNucleus` mesh, 4.92 µm out that way) to the centroid, along the site's up
 * (the pit's inward normal in the cell frame). The arrival comes down that axis, so the camera
 * crosses 1.23 µm of chromatin to reach the pivot, not 4.9; the nucleolus stays 2.3 µm off.
 * ganglionPivotCellUm.parity.test.ts measures it on the mesh where the bake is present.
 */
export const GANGLION_PIVOT_CELL_UM: Readonly<Vec3> = [0.073, 3.635, 0.637];
