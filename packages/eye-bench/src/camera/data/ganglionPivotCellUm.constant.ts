import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';

/**
 * GANGLION_PIVOT_CELL_UM — where the ganglion and fovea turntables pivot, cell µm (the frame of
 * ganglion-chain.glb, origin the nucleus's volume centroid): a fifth of the way in from the envelope
 * (`ganglionNucleus`) to the centroid, on the envelope's top, toward the nucleolus side. Chosen by
 * a search over the envelope for a sight line that a mitochondrion or
 * dense body keeps 1 µm off, straight down the site's up and at elev 60 heading 180, with ~1.2 µm
 * of chromatin in front and the nucleolus 1.5 µm off; the old point on the up axis had a
 * mitochondrion across it at every heading. ganglionPivotCellUm.parity.test.ts re-measures it.
 */
export const GANGLION_PIVOT_CELL_UM: Readonly<Vec3> = [-2.395, 3.26, -1.183];
