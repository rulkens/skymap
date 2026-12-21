/**
 * Memoise a spec function by its argument tuple, so equal arguments give the same
 * object. The pipeline cache keys by spec identity: a fresh object per call would
 * compile the same pipeline once per caller (24 of the 130 boot compiles were such
 * duplicates). Arguments must be primitives, compared by value.
 */
export function specFamily<A extends readonly unknown[], S>(
  build: (...args: A) => S,
): (...args: A) => S {
  const made = new Map<string, S>();
  return (...args) => {
    const key = JSON.stringify(args);
    let spec = made.get(key);
    if (spec === undefined) {
      spec = build(...args);
      made.set(key, spec);
    }
    return spec;
  };
}
