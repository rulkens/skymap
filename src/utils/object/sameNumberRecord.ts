/** Whether two flat number records hold the same keys with the same values; both absent counts as
 * the same. A host may hand a fresh record every frame, so `===` alone would always miss. */
export function sameNumberRecord(
  a: Readonly<Record<string, number>> | undefined,
  b: Readonly<Record<string, number>> | undefined,
): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key]);
}
