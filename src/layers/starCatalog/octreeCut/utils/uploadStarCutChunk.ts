import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import type { OctreeChunkHost } from '../@types/OctreeChunkHost';
import type { StarSourceGpu } from '../../survey/@types/StarSourceGpu';
import type { StarSurveyEntry } from '../../survey/@types/StarSurveyEntry';
import {
  CUT_NODE_WORDS,
  OPACITY_CHANNELS,
  WORD_BYTES,
  chunkRootRefineDeltas,
  packOctreeChunkNodes,
} from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCutGpu } from '../@types/StarCutGpu';
import { writeStarCutRootWords } from './writeStarCutRootWords';
import { writeStarCutSlotRows } from './writeStarCutSlotRows';

/** Write a landed chunk's rows into `slot`, zero its fades, then mark its roots resident. */
export function uploadStarCutChunk(
  device: GPUDevice,
  { octree }: StarSurveyEntry,
  gpu: StarSourceGpu,
  capture: StarCutGpu | undefined,
  slot: number,
  chunk: OctreeChunk<{ readonly count: number }>,
  host: OctreeChunkHost,
): void {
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
  device.queue.writeBuffer(gpu.nodes, nodeBase * CUT_NODE_WORDS * WORD_BYTES, rows);
  writeStarCutSlotRows(device, gpu.slotRows, slot, chunk.nodes.count);
  const zeros = new Float32Array(octree.chunkNodeCap * OPACITY_CHANNELS);
  for (const cut of [gpu, capture]) {
    if (cut === undefined) continue;
    device.queue.writeBuffer(cut.opacity, nodeBase * OPACITY_CHANNELS * WORD_BYTES, zeros);
  }
  const deltas = chunkRootRefineDeltas(chunk, roots);
  chunk.ref.roots.forEach((row, k) =>
    writeStarCutRootWords(device, gpu.nodes, host, row, deltas[k]!),
  );
}
