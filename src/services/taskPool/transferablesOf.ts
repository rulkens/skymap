import type { Plain } from './@types/Plain';

/**
 * Every ArrayBuffer under `value`, each once: two views of one buffer must not list it twice
 * (a duplicate in the transfer list throws DataCloneError). Walks arrays and own props.
 */
export function transferablesOf(value: Plain): Transferable[] {
  const buffers = new Set<ArrayBuffer>();
  const walk = (v: Plain): void => {
    if (typeof v !== 'object' || v === null) return;
    if (v instanceof ArrayBuffer) buffers.add(v);
    else if (ArrayBuffer.isView(v)) {
      if (v.buffer instanceof ArrayBuffer) buffers.add(v.buffer);
    } else if (Array.isArray(v)) v.forEach(walk);
    else Object.values(v).forEach(walk);
  };
  walk(value);
  return [...buffers];
}
