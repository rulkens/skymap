import type { OctreeCutSource } from '../@types/OctreeCutSource';
import { WORD_BYTES } from '../../../../services/gpu/octree/octreeCutLayout';

/** The slot's resident row count, 0 when empty (`cut.wesl` skips the rest). */
export function writeStarCutSlotRows(
  device: GPUDevice,
  entry: OctreeCutSource,
  slot: number,
  rows: number,
): void {
  device.queue.writeBuffer(entry.slotRows, slot * WORD_BYTES, new Uint32Array([rows]));
}
