const views = new WeakMap<GPUTexture, Map<string, GPUTextureView>>();

/**
 * `texture`'s view for `descriptor` (a cube, a layer of an array), made once per distinct
 * descriptor, so it is a stable `cachedBindGroup` key: a view made per draw would be a new group
 * each frame. The view dies with its texture.
 */
export function textureView(
  texture: GPUTexture,
  descriptor: GPUTextureViewDescriptor,
): GPUTextureView {
  let byDescriptor = views.get(texture);
  if (byDescriptor === undefined) {
    byDescriptor = new Map();
    views.set(texture, byDescriptor);
  }
  const key = JSON.stringify(descriptor);
  let view = byDescriptor.get(key);
  if (view === undefined) {
    view = texture.createView(descriptor);
    byDescriptor.set(key, view);
  }
  return view;
}
