import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import type { OctreeChunkHost } from '../@types/OctreeChunkHost';
import type { OctreeCutSource } from '../@types/OctreeCutSource';
import { writeStarCutRootWords } from './writeStarCutRootWords';
import { writeStarCutSlotRows } from './writeStarCutSlotRows';

/** Mark every root of the slot's `chunk` in `host` unresident, then empty the slot. */
export function evictStarCutChunk(
  device: GPUDevice,
  entry: OctreeCutSource,
  slot: number,
  chunk: OctreeChunk<{ readonly count: number }>,
  host: OctreeChunkHost,
): void {
  // Every root stops refining before its rows go; a landing rewrites every row of the slot.
  for (const row of chunk.ref.roots) writeStarCutRootWords(device, entry, host, row, null);
  writeStarCutSlotRows(device, entry, slot, 0);
}
