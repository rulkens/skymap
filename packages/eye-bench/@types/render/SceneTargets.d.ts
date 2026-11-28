/** The bench presenter's per-size targets: multisampled scene, its resolve, depth, present bind group. */
export type SceneTargets = {
  readonly width: number;
  readonly height: number;
  readonly textures: readonly GPUTexture[];
  readonly color: GPUTextureView;
  readonly resolve: GPUTextureView;
  readonly depth: GPUTextureView;
  readonly bindGroup: GPUBindGroup;
  /** The bloom's targets under the app's row names: `hdr` (the resolve) and `bloom0`..`bloom4`. */
  readonly bloom: ReadonlyMap<
    string,
    { readonly texture: GPUTexture; readonly view: GPUTextureView }
  >;
};
