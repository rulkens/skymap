import type { FieldPerfGpuCalls } from './FieldPerfGpuCalls';
import type { FieldPerfTier } from './FieldPerfTier';

/**
 * One pose's wall-clock ms per frame: `drops` are what each tier costs,
 * `fieldOff` the frame without the analytic field, `totalLast` the closing
 * 'all' run.
 */
export type FieldPerfRow = {
  readonly pose: string;
  readonly total: number;
  readonly drops: Readonly<Record<FieldPerfTier, number>>;
  readonly fieldOff: number;
  readonly totalLast: number;
  readonly counts: FieldPerfGpuCalls;
};
