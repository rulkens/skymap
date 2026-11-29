import type { EyeMeshPart } from '../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { MeshComponents } from '../mesh/MeshComponents';

/** One cell part's mesh as a label's anchors are read from it, with its pieces. */
export type CellRoleMesh = {
  readonly partId: string;
  readonly mesh: EyeMeshPart;
  readonly components: MeshComponents;
};
