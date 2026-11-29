import type { CellPart } from '../../chain/@types/CellPart';

/** One part of the chain's neighbours file (`NEIGHBOUR_PARTS`): no Model toggle of its own, all of
 * them behind the one Neighbours row, and always a rim-only ghost (retinalCells/cell/ghostFragment.wesl). */
export type NeighbourPart = Pick<CellPart, 'id' | 'node' | 'colour' | 'tone'>;
