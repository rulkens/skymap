import type { OctreeChunkHost } from '../../octreeCut/@types/OctreeChunkHost';
import type { StarSurveyEntry } from '../@types/StarSurveyEntry';

/** The rows holding a chunk's roots: the index (`hostSlot` null), or another chunk's slot. */
export function starChunkHost(
  { octree, slotChunks }: StarSurveyEntry,
  hostSlot: number | null,
): OctreeChunkHost {
  if (hostSlot === null) return { nodes: octree.nodes, nodeBase: 0 };
  return {
    nodes: slotChunks[hostSlot]!.nodes,
    nodeBase: octree.nodes.count + hostSlot * octree.chunkNodeCap,
  };
}
