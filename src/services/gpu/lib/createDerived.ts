/**
 * createDerived — the value-returning, key-derived sibling of
 * `createKeyedRebuild`: instead of a dirty flag over a `void` build, it holds
 * a memoized `T` keyed on element-wise `Object.is`, over an argument the caller supplies on every read (so the node holds no closure over mutable input). No `invalidate` — the key
 * is re-read at every `get()`, so a node cannot go stale.
 */

import type { Derived } from '../../../@types/gpu/Derived';

export function createDerived<T, A = void>(spec: {
  readonly key: (arg: A) => readonly unknown[];
  readonly compute: (arg: A) => T;
}): Derived<T, A> {
  let lastKey: readonly unknown[] | undefined;
  let value: T;

  return {
    get(arg: A): T {
      const key = spec.key(arg);
      if (lastKey === undefined || !sameKey(lastKey, key)) {
        // Recorded only after `compute` returns: a throw must leave the node
        // owing its work, not remember the key and hand every later `get()` at
        // it an unassigned `value` typed as `T`.
        const computed = spec.compute(arg);
        lastKey = key;
        value = computed;
      }
      return value;
    },
  };
}

function sameKey(a: readonly unknown[], b: readonly unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!Object.is(a[i], b[i])) return false;
  }
  return true;
}
