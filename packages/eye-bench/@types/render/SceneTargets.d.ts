/** The bench presenter's per-size targets: multisampled scene, its resolve, depth, present bind group. */
export type SceneTargets = {
  readonly width: number;
  readonly height: number;
  readonly textures: readonly GPUTexture[];
  readonly color: GPUTextureView;
  readonly resolve: GPUTextureView;
  readonly depth: GPUTextureView;
  readonly bindGroup: GPUBindGroup;
};
