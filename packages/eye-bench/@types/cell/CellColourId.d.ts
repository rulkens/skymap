import type { CELL_COLOURS } from '../../src/cell/data/cellColours.constant';

/** The id of every cell palette colour, as literals. */
export type CellColourId = (typeof CELL_COLOURS)[number]['id'];
