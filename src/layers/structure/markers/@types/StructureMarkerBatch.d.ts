import type { StructureId } from '../../../../@types/data/structure/StructureId';
import type { StructureMarkerColumns } from './StructureMarkerColumns';

/**
 * The marker set `drawStructureMarkers` last packed and uploaded, which the ring pick reads
 * (it cannot re-plan). Instances sit in per-category runs, so one draw per run keeps each
 * category's instance_index 0..count-1, the index the CPU pick resolver expects.
 */
export type StructureMarkerBatch = {
  readonly categories: readonly StructureId[];
  readonly owned: ReadonlySet<StructureId>;
  /** The eye the instances were packed against: draw and pick rebase their matrix on it. */
  readonly eye: [number, number, number];
  readonly offsets: Record<StructureId, number>;
  readonly counts: Record<StructureId, number>;
  total: number;
  /** Doubles (all four together) to fit the descriptor set: the count is data-driven, and a cap would drop whole categories. */
  columns: StructureMarkerColumns;
};
