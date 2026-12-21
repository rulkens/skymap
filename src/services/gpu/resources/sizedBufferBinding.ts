const bindings = new WeakMap<GPUBuffer, Map<string, GPUBufferBinding>>();

/**
 * `buffer` bound at `size` bytes from `offset`, made once per (offset, size). A slot of a
 * larger buffer binds just that slot's bytes, and the object is a stable `cachedBindGroup` key.
 */
export function sizedBufferBinding(buffer: GPUBuffer, size: number, offset = 0): GPUBufferBinding {
  let byRange = bindings.get(buffer);
  if (byRange === undefined) {
    byRange = new Map();
    bindings.set(buffer, byRange);
  }
  const key = `${offset}:${size}`;
  let binding = byRange.get(key);
  if (binding === undefined) {
    binding = { buffer, offset, size };
    byRange.set(key, binding);
  }
  return binding;
}
