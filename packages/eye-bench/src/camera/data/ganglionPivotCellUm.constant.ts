import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import placement from './benchPlacement.json';

/**
 * GANGLION_PIVOT_CELL_UM — where the ganglion and fovea turntables pivot, cell µm (the frame of
 * ganglion-chain.glb, origin the nucleus's volume centroid): a point a fifth to a quarter of the way
 * in from the nuclear envelope (`ganglionNucleus`) to the centroid, chosen by the cell pipeline's
 * search (scripts/cells/bake/searchGanglionPivot.py) for a sight line that a mitochondrion or dense
 * body keeps 1 µm off, straight down the site's up and at elev 60 heading 180, with little chromatin
 * in front and the nucleolus 1.5 µm off. Generated (`benchPlacement.json`, published by
 * useCandidate.py); ganglionPivotCellUm.parity.test.ts re-measures it on the meshes.
 */
export const GANGLION_PIVOT_CELL_UM = placement.ganglionPivotCellUm as unknown as Readonly<Vec3>;
