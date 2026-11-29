import type { CellColourId } from '../../../../src/layers/retinalCells/chain/@types/CellColourId';

/** One swatch of the cells' palette (`CELL_COLOURS`): a link-addressable parameter that every part
 * drawn in its colour shares, in both scenes and on the neighbours' ghosts. */
export type CellColour = {
  /** The palette colour it sets, which the cell parts name in their `colour`. */
  readonly id: CellColourId;
  /** What it colours, for its swatch's name ("Cone" → "Cone colour"). */
  readonly label: string;
  readonly urlKey: string;
  /** The palette's default (`CELL_PALETTE`). */
  readonly default: `#${string}`;
};
