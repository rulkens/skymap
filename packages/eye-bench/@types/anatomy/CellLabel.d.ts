import type { CellAnchor } from './CellAnchor';
import type { CellLabelRole } from './CellLabelRole';
import type { CellMeshOf } from './CellMeshOf';

/** One labelled cell or cell part, shared by the cell scene and the chain in the eye. */
export type CellLabel = {
  readonly id: string;
  /** The text drawn. */
  readonly name: string;
  /** Its candidates, read from the loaded file's meshes once; none where the file lacks the
   * parts, so the cone's labels are the chain's only. */
  readonly anchors: (meshOf: CellMeshOf) => readonly CellAnchor[];
  /** For a part of a cell, the parts that make that cell's body: the part is named only once the
   * body spans CELL_PARTS_MIN_SPAN_CSS_PX, so from afar the cells' names stand alone. */
  readonly bodyOf?: readonly CellLabelRole[];
};
