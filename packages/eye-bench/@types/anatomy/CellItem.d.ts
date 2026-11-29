import type { CellRoleMesh } from './CellRoleMesh';

/** The vertices of one cell part a label names: all of it, one piece, or where it meets another part. */
export type CellItem = {
  readonly part: CellRoleMesh;
  readonly vertices: Uint32Array;
};
