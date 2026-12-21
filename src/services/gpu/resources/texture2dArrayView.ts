const views = new WeakMap<GPUTexture, GPUTextureView>();

/**
 * The `2d-array` view of `texture`, made once. A one-layer array's default view is `2d`, which a
 * `2d-array` layout rejects, and a view made per draw would be a new `cachedBindGroup` key each frame.
 */
export function texture2dArrayView(texture: GPUTexture): GPUTextureView {
  let view = views.get(texture);
  if (view === undefined) {
    view = texture.createView({ dimension: '2d-array' });
    views.set(texture, view);
  }
  return view;
}
