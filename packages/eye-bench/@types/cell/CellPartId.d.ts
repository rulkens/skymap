import type { CELL_PARTS } from '../../src/cell/data/cellParts.constant';

/** The id of every row of `CELL_PARTS`, as literals: its Model toggle's id too. */
export type CellPartId = (typeof CELL_PARTS)[number]['id'];
