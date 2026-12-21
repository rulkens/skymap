import type { Octree } from '../../../../@types/octree/Octree';

/** Rows in a source's cut tables: the index's nodes, then `slots` chunk slots of `chunkNodeCap` each. */
export function starCutPoolRows(octree: Octree<{ readonly count: number }>, slots: number): number {
  return octree.nodes.count + slots * octree.chunkNodeCap;
}
