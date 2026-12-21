import { storageBuffer } from '../../../../../services/gpu/resources/storageBuffer';
import { CUT_NODE_WORDS, WORD_BYTES } from '../../../../../services/gpu/octree/octreeCutLayout';
import type { StarCutArgs } from '../../../octreeCut/@types/StarCutArgs';
import { starCutPoolRows } from '../../../octreeCut/utils/starCutPoolRows';
import { starCutRecord } from '../../../octreeCut/utils/starCutRecord';
import type { StarSourceRecord } from '../../@types/StarSourceRecord';
import { GPU_RECORD_WORDS } from '../packStarGpuRecords';

/** A catalog's buffers: the live cut, the node table and the pool-sized records. */
export function starSourceRecord({ octree, slots }: StarCutArgs): StarSourceRecord {
  return {
    ...starCutRecord(octree, slots),
    nodes: storageBuffer(starCutPoolRows(octree, slots) * CUT_NODE_WORDS * WORD_BYTES),
    slotRows: storageBuffer(Math.max(1, slots) * WORD_BYTES),
    records: storageBuffer(
      (octree.records.count + slots * octree.chunkCapacity) * GPU_RECORD_WORDS * WORD_BYTES,
    ),
  };
}
