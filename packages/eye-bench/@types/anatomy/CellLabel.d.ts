import type { Vec3 } from '../../../shared/src/@types/math/Vec3';
import type { CellMeshId } from '../../../../src/layers/retinalCells/chain/@types/CellMeshId';
import type { CellAnchor } from './CellAnchor';
import type { CellMeshOf } from './CellMeshOf';

/** One labelled cell or cell part, shared by the cell scene and the chain in the eye. */
export type CellLabel = {
  readonly id: string;
  /** The text drawn. */
  readonly name: string;
  /** Its candidates, read from the loaded file's meshes once; none where the file lacks the
   * parts, so the cone's labels are the chain's only. `windowPathUm` is the file's
   * `CellAsset.windowPathUm`, null where none. */
  readonly anchors: (
    meshOf: CellMeshOf,
    windowPathUm: readonly Readonly<Vec3>[] | null,
  ) => readonly CellAnchor[];
  /** For a part of a cell, the parts that make that cell's body: the part is named only once the
   * body spans CELL_PARTS_MIN_SPAN_CSS_PX, so from afar the cells' names stand alone. */
  readonly bodyOf?: readonly CellMeshId[];
};
