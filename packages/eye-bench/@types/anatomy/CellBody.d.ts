import type { BoundingSphere } from '../mesh/BoundingSphere';
import type { CellMeshId } from '../../../../src/layers/retinalCells/chain/@types/CellMeshId';

/** One cell's body as its parts' labels wait on it (`CellLabel.bodyOf`): the parts, and their
 * sphere in the file's µm. */
export type CellBody = {
  readonly parts: readonly CellMeshId[];
  readonly sphere: BoundingSphere;
};
