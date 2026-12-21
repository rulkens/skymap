const bindings = new WeakMap<GPUBuffer, GPUBufferBinding>();

/**
 * `buffer` bound at `size` bytes, made once. A dynamic-offset slot binds one slot's bytes, not the
 * whole buffer, and the object is a stable `cachedBindGroup` key (one size per buffer).
 */
export function sizedBufferBinding(buffer: GPUBuffer, size: number): GPUBufferBinding {
  let binding = bindings.get(buffer);
  if (binding === undefined) {
    binding = { buffer, size };
    bindings.set(buffer, binding);
  }
  return binding;
}
