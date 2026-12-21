import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import type { OctreeChunkHost } from '../@types/OctreeChunkHost';
import type { OctreeCutSource } from '../@types/OctreeCutSource';
import {
  CUT_NODE_WORDS,
  OPACITY_CHANNELS,
  WORD_BYTES,
  chunkRootRefineDeltas,
  packOctreeChunkNodes,
} from '../../../../services/gpu/octree/octreeCutLayout';
import { writeStarCutRootWords } from './writeStarCutRootWords';
import { writeStarCutSlotRows } from './writeStarCutSlotRows';

/** Write a landed chunk's rows into `slot`, zero its fades, then mark its roots resident. */
export function uploadStarCutChunk(
  device: GPUDevice,
  entry: OctreeCutSource,
  slot: number,
  chunk: OctreeChunk<{ readonly count: number }>,
  host: OctreeChunkHost,
): void {
  const { octree } = entry;
  const roots = chunk.ref.roots.map((row) => ({
    level: host.nodes.level[row]!,
    morton: host.nodes.morton[row]!,
    rootRow: host.nodeBase + row,
  }));
  const nodeBase = octree.nodes.count + slot * octree.chunkNodeCap;
  const rows = packOctreeChunkNodes(
    chunk,
    roots,
    { nodeBase, recordBase: octree.records.count + slot * octree.chunkCapacity },
    octree.chunkNodeCap,
  );
  // Rows and fades first, every root's resident bit last: no frame refines a
  // root over another chunk's rows.
  device.queue.writeBuffer(entry.nodes, nodeBase * CUT_NODE_WORDS * WORD_BYTES, rows);
  writeStarCutSlotRows(device, entry, slot, chunk.nodes.count);
  const zeros = new Float32Array(octree.chunkNodeCap * OPACITY_CHANNELS);
  for (const state of [entry.live, entry.capture]) {
    if (state === null) continue;
    device.queue.writeBuffer(state.opacity, nodeBase * OPACITY_CHANNELS * WORD_BYTES, zeros);
  }
  const deltas = chunkRootRefineDeltas(chunk, roots);
  chunk.ref.roots.forEach((row, k) => writeStarCutRootWords(device, entry, host, row, deltas[k]!));
}
