import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { StarCutRecord } from '../../octreeCut/@types/StarCutRecord';

/** One loaded catalog's GPU objects, made together at its upload and freed together at its release. */
export type StarSourceRecord = StarCutRecord & {
  /** `indexNodes + slots·chunkNodeCap` rows of the cut's node table. */
  readonly nodes: StorageBufferSpec;
  /** One u32 per slot: the resident chunk's row count, 0 when empty (`cut.wesl` skips the rest). */
  readonly slotRows: StorageBufferSpec;
  /** `packStarGpuRecords`' blob (`array<u32>`, two u32 per record). */
  readonly records: StorageBufferSpec;
};
