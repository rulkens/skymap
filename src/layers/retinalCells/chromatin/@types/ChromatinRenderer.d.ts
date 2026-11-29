import type { CellDrawFlags } from '../../chain/@types/CellDrawFlags';

/** The chromatin inside one cell file's nucleus (`createChromatinRenderer`), drawn by that file's
 * renderer between its opaque parts and its films, with the eye's light already bound at group 0. */
export type ChromatinRenderer = {
  /** `clipFromCell` takes the file's µm to clip space, as the cell's own parts are drawn; the cut
   * is in the lit frame, as the flags carry it; `colour` the Chromatin swatch's sRGB hex; `reveal`
   * the share of every item's size drawn (`CellDrawFlags.chromatin`, above 0). */
  readonly draw: (
    pass: GPURenderPassEncoder,
    clipFromCell: Float32Array,
    clipPlane: CellDrawFlags['clipPlane'],
    colour: `#${string}`,
    reveal: number,
  ) => void;
  readonly destroy: () => void;
};
