/**
 * samplesUnion — the `samples` of two render steps folded into one: both lists,
 * first-seen order, no repeats. Undefined when neither samples anything, so a
 * folded step that sampled nothing keeps no `samples` field.
 */
export function samplesUnion(
  a: readonly string[] | undefined,
  b: readonly string[] | undefined,
): readonly string[] | undefined {
  const rows = [...new Set([...(a ?? []), ...(b ?? [])])];
  return rows.length === 0 ? undefined : rows;
}
