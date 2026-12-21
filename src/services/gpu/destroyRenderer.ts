import type { Renderer } from '../../@types/rendering/Renderer';

/**
 * Destroys every GPU buffer, texture and query set reachable from `renderer.resources`,
 * recursing into plain records, arrays and Maps. Never the device, never a view or sampler
 * (they die with their texture). A texture shared between two renderers must live in one.
 */
export function destroyRenderer(renderer: Renderer): void {
  destroyReachable(renderer.resources, new Set());
}

function destroyReachable(value: unknown, seen: Set<object>): void {
  if (typeof value !== 'object' || value === null || seen.has(value)) return;
  seen.add(value);
  if (isGpuObject(value)) {
    value.destroy();
  } else if (value instanceof Map) {
    for (const entry of value.values()) destroyReachable(entry, seen);
  } else if (Array.isArray(value)) {
    for (const entry of value) destroyReachable(entry, seen);
  } else if (Object.getPrototypeOf(value) === Object.prototype) {
    for (const entry of Object.values(value)) destroyReachable(entry, seen);
  }
}

// Duck-typed on `destroy()`: a buffer, texture or query set has one, a plain record or a view
// does not. The fake device's objects match too, so tests need no `GPUBuffer` global.
function isGpuObject(value: object): value is { destroy(): void } {
  return typeof (value as { destroy?: unknown }).destroy === 'function';
}
