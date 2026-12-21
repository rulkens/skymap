/** The sun shadow array: a 2D view per layer to render into, one array view to read. */
export type MeshShadowMap = {
  readonly mapPx: number;
  readonly texture: GPUTexture;
  readonly view: GPUTextureView;
  readonly layerViews: readonly GPUTextureView[];
};
