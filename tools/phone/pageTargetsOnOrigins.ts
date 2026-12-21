/** The page targets whose URL sits on one of `origins`; an origin matches whole (`https://a.com` is not `https://a.com.evil`). */
export function pageTargetsOnOrigins<T extends { type: string; url: string }>(
  targets: readonly T[],
  origins: readonly string[],
): T[] {
  const wanted = new Set(origins.map((o) => o.replace(/\/+$/, '')));
  return targets.filter((t) => {
    if (t.type !== 'page') return false;
    try {
      return wanted.has(new URL(t.url).origin);
    } catch {
      return false;
    }
  });
}
