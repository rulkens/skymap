import type { CellPart } from './CellPart';

/** One part of the chain's neighbours file (`NEIGHBOUR_PARTS`): no Model toggle of its own, all of
 * them behind the one Neighbours row, and always a quiet film (`NEIGHBOUR_LOOK`). */
export type NeighbourPart = Pick<CellPart, 'id' | 'node' | 'colour'>;
