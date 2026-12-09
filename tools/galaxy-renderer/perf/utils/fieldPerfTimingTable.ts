import type { FieldPerfRow } from '../../@types/perf/FieldPerfRow';

/** `console.table` rows of ms per frame: the two 'all' runs, each tier's drop, then the field off. */
export function fieldPerfTimingTable(rows: readonly FieldPerfRow[]): Record<string, string>[] {
  return rows.map((row) => ({
    pose: row.pose,
    total: row.total.toFixed(2),
    'total (last)': row.totalLast.toFixed(2),
    ...Object.fromEntries(Object.entries(row.drops).map(([tier, ms]) => [tier, ms.toFixed(2)])),
    'field off': row.fieldOff.toFixed(2),
  }));
}
