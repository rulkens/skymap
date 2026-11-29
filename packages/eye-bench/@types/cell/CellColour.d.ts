/** One colour of the cell palette (`CELL_COLOURS`): a link-addressable parameter that every part
 * reading it shares, in both scenes and on the neighbours' ghosts. */
export type CellColour = {
  /** The parameter's id, which parts name in their `colour`. */
  readonly id: string;
  /** What it colours, for its swatch's name ("Cone" → "Cone colour"). */
  readonly label: string;
  readonly urlKey: string;
  /** sRGB `#RRGGBB`, upper case (the Blender scene's); shaded in linear light. */
  readonly default: `#${string}`;
};
