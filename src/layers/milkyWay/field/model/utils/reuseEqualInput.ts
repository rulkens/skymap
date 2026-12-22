import type { GalaxyFieldMixtureInput } from '../../mixture/@types/GalaxyFieldMixtureInput';

/**
 * The previous input's objects wherever `next` is deep-equal, at every depth: a structured clone
 * gives every call fresh objects, and the model's nodes key on sub-object identity (`input.geometry`,
 * `fieldTuning.arms`, ...), so without this every call would recompute every node.
 */
export function reuseEqualInput(
  prev: GalaxyFieldMixtureInput | null,
  next: GalaxyFieldMixtureInput,
): GalaxyFieldMixtureInput {
  const share = (a: unknown, b: unknown): unknown => {
    if (Object.is(a, b) || a === null || b === null) return b;
    if (typeof a !== 'object' || typeof b !== 'object') return b;
    if (ArrayBuffer.isView(a) || ArrayBuffer.isView(b)) {
      const [x, y] = [a, b] as unknown as ArrayLike<number>[];
      return ArrayBuffer.isView(a) &&
        ArrayBuffer.isView(b) &&
        x!.length === y!.length &&
        Array.from(x!).every((v, i) => Object.is(v, y![i]))
        ? a
        : b;
    }
    if (Array.isArray(a) !== Array.isArray(b)) return b;
    const [ka, kb] = [Object.keys(a), Object.keys(b)];
    const source = b as Record<string, unknown>;
    const old = a as Record<string, unknown>;
    const merged = kb.map((k) => [k, k in old ? share(old[k], source[k]) : source[k]] as const);
    const same = ka.length === kb.length && merged.every(([k, v]) => Object.is(v, old[k]));
    if (same) return a;
    return Array.isArray(b) ? merged.map(([, v]) => v) : Object.fromEntries(merged);
  };
  return prev === null ? next : (share(prev, next) as GalaxyFieldMixtureInput);
}
