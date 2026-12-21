import type { OctreeChunkHost } from '../@types/OctreeChunkHost';
import {
  CUT_NODE_WORDS,
  NODE_BITS_WORD,
  NODE_REFINE_DELTA_WORD,
  WORD_BYTES,
  writeChunkRootWords,
} from '../../../../services/gpu/octree/octreeCutLayout';

/** A root's two residency words in its host's rows: as packed, or with its chunk resident. */
export function writeStarCutRootWords(
  device: GPUDevice,
  nodes: GPUBuffer,
  host: OctreeChunkHost,
  row: number,
  refineDelta: number | null,
): void {
  const words = new Uint32Array(2);
  writeChunkRootWords(words, host.nodes, row, refineDelta);
  const at = (host.nodeBase + row) * CUT_NODE_WORDS;
  device.queue.writeBuffer(nodes, (at + NODE_BITS_WORD) * WORD_BYTES, words, 0, 1);
  device.queue.writeBuffer(nodes, (at + NODE_REFINE_DELTA_WORD) * WORD_BYTES, words, 1, 1);
}
