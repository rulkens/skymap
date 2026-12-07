import type { FieldCacheSpan } from '../@types/FieldCacheSpan';
import type { FieldInstanceRange } from '../@types/FieldInstanceRange';

/**
 * fieldSpanRange — a build step's share of the instances `range` holds. Both
 * ends floor the same fraction their neighbour floors, so a tier's spans tile
 * the list: no instance is drawn twice (the passes blend additively) and none
 * is skipped.
 */
export function fieldSpanRange(
  { first, count }: FieldInstanceRange,
  { from, to }: FieldCacheSpan,
): FieldInstanceRange {
  const start = Math.floor(from * count);
  return { first: first + start, count: Math.floor(to * count) - start };
}
