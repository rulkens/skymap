import type { SourceId } from '../../../../@types/data/SourceId';
import type { Octree } from '../../../../@types/octree/Octree';
import type { OctreeCutSource } from '../@types/OctreeCutSource';
import type { OctreeDrawStream } from '../@types/OctreeDrawStream';
import { createResource } from '../../../../services/gpu/resources/createResource';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import {
  CUT_NODE_WORDS,
  WORD_BYTES,
  checkOctreePoolCaps,
  packOctreeCutNodes,
} from '../../../../services/gpu/octree/octreeCutLayout';
import { createStarCutState } from './createStarCutState';
import { starCutPoolRows } from './starCutPoolRows';

/**
 * Build a source's pool-sized cut buffers (index rows, then `slots` chunk slots) and its live
 * cut; `null` for an empty octree. Throws, creating nothing, past a pool cap.
 */
export function createStarCutSource(
  device: GPUDevice,
  source: SourceId,
  octree: Octree<{ readonly count: number }>,
  slots: number,
  streams: Readonly<Record<OctreeDrawStream, GPUBuffer>>,
): OctreeCutSource | null {
  if (octree.records.count === 0) return null;
  checkOctreePoolCaps(octree, slots);
  const packed = packOctreeCutNodes(octree);
  const nodes = createResource(
    device,
    storageBuffer(
      `star-cut-nodes-${source}`,
      starCutPoolRows(octree, slots) * CUT_NODE_WORDS * WORD_BYTES,
    ),
  );
  device.queue.writeBuffer(nodes, 0, packed);
  const slotRows = createResource(
    device,
    storageBuffer(`star-cut-slot-rows-${source}`, Math.max(1, slots) * WORD_BYTES),
  );
  return {
    octree,
    slots,
    nodes,
    slotRows,
    live: createStarCutState(device, `${source}`, octree, slots, nodes, slotRows, streams),
    capture: null,
  };
}
