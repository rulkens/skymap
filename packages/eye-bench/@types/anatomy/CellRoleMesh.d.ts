import type { EyeMeshPart } from '../../../../src/@types/eye/EyeMeshPart';
import type { MeshComponents } from '../../../../src/@types/mesh/MeshComponents';

/** One cell part's mesh as a label's anchors are read from it, with its pieces. */
export type CellRoleMesh = {
  readonly partId: string;
  readonly mesh: EyeMeshPart;
  readonly components: MeshComponents;
};
