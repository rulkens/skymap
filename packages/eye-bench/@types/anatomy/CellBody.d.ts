import type { BoundingSphere } from '../mesh/BoundingSphere';
import type { ModelPartId } from '../model/ModelPartId';

/** One cell's body as its parts' labels wait on it (`CellLabel.bodyOf`): the parts, and their
 * sphere in the file's µm. */
export type CellBody = {
  readonly parts: readonly ModelPartId[];
  readonly sphere: BoundingSphere;
};
