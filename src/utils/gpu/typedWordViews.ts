import type { TypedWordViews } from '../../@types/gpu/TypedWordViews';

const cache = new WeakMap<ArrayBufferView, TypedWordViews>();

/** The f32/i32/u32 views of `target`'s bytes, built once per target. */
export function typedWordViews(target: ArrayBufferView): TypedWordViews {
  const known = cache.get(target);
  if (known) return known;
  const { buffer, byteOffset, byteLength } = target;
  const words = byteLength >> 2;
  const views = {
    f32: new Float32Array(buffer, byteOffset, words),
    i32: new Int32Array(buffer, byteOffset, words),
    u32: new Uint32Array(buffer, byteOffset, words),
  };
  cache.set(target, views);
  return views;
}
