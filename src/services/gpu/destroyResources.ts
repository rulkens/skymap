/**
 * Destroys every GPU buffer, texture and query set reachable from `value`, recursing into plain
 * records, arrays and Maps. Never the device, never a view or sampler (they die with their
 * texture). A texture shared between two holders must live in one.
 */
export function destroyResources(value: unknown, seen: Set<object> = new Set()): void {
  if (typeof value !== 'object' || value === null || seen.has(value)) return;
  seen.add(value);
  if (isGpuObject(value)) {
    value.destroy();
  } else if (value instanceof Map) {
    for (const entry of value.values()) destroyResources(entry, seen);
  } else if (Array.isArray(value)) {
    for (const entry of value) destroyResources(entry, seen);
  } else if (Object.getPrototypeOf(value) === Object.prototype) {
    for (const entry of Object.values(value)) destroyResources(entry, seen);
  }
}

// Duck-typed on `destroy()`: a buffer, texture or query set has one, a plain record or a view
// does not. The fake device's objects match too, so tests need no `GPUBuffer` global.
function isGpuObject(value: object): value is { destroy(): void } {
  return typeof (value as { destroy?: unknown }).destroy === 'function';
}
