import type { FieldPerfKnockout } from './FieldPerfKnockout';

/**
 * One pose's wall-clock ms per frame: `drops` are what each knock-out removes,
 * `fieldOff` the frame without the analytic field, `totalLast` the closing
 * 'all' run.
 */
export type FieldPerfRow = {
  readonly pose: string;
  readonly total: number;
  readonly drops: Readonly<Record<FieldPerfKnockout, number>>;
  readonly fieldOff: number;
  readonly totalLast: number;
};
