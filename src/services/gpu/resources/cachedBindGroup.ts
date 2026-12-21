const cache = new WeakMap<object, GPUBindGroup>();

/**
 * A bind group over resources that live as long as `key` (a renderer's own buffer): `make` runs
 * once, so a draw asks every frame and allocates nothing after the first. Never for a group over
 * a view that is recreated (a render target resized): rebuild those per draw.
 */
export function cachedBindGroup(key: object, make: () => GPUBindGroup): GPUBindGroup {
  let group = cache.get(key);
  if (!group) {
    group = make();
    cache.set(key, group);
  }
  return group;
}
