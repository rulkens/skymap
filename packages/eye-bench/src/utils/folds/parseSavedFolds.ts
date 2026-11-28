/** The open flags a saved string holds; anything that is not a key with a boolean is dropped, so a
 * damaged or foreign entry falls back to the defaults. */
export function parseSavedFolds(raw: string | null): Record<string, boolean> {
  if (raw === null) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed).filter(
      (entry): entry is [string, boolean] => typeof entry[1] === 'boolean',
    ),
  );
}
