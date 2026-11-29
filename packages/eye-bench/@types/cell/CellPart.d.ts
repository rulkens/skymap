/** One part of a baked cell file (`CELL_PARTS`, `CHAIN_PARTS`): its Model toggle, its GLB node
 * and its look. */
export type CellPart = {
  /** The Model toggle's id. */
  readonly id: string;
  readonly label: string;
  readonly urlKey: string;
  /** The node the bake script writes it under; a part whose node is missing is not drawn. */
  readonly node: string;
  /** Display colour, sRGB `#RRGGBB` (the Blender scene's); shaded in linear light. */
  readonly colour: `#${string}`;
  /** Opaque soft tissue, or the translucent wet film drawn after it. */
  readonly look: 'tissue' | 'film';
  /** Built from textbook sizes where the EM data holds nothing (the cone past its foot); absent
   * for a part traced from the data. */
  readonly modelled?: true;
  /** Its role for the chromatin (`createChromatinRenderer`): the envelope it fills, which turns
   * into a film over a chromatin-coloured inner wall while Chromatin is on, or a body it keeps out
   * of (the nucleolus). */
  readonly chromatin?: 'envelope' | 'excluded';
};
