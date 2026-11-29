/** The cell's own placement group (retinalCells/cell/io.wesl `CellPlacement`): its size and float
 * offsets, a mat3x3's columns padded to four floats each. Pinned by cellPlacement.parity.test.ts.
 * The eye's light uniforms the cell also writes: eyeUniformsLayout.constants.ts. */
export const CELL_PLACEMENT_BYTES = 176;
export const CLIP_FROM_CELL_FLOATS = 0;
export const EYE_FROM_CELL_FLOATS = 16;
export const NORMAL_FROM_CELL_FLOATS = 32;
