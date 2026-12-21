/** VolumeRegionGpu — the record per attached detail region, apart from `VolumeFieldGpu` so a base
 *  re-upload leaves it bound. The region host owns the texture, so only its view is held:
 *  `destroyRenderer` never frees a view. */

export type VolumeRegionGpu = {
  uniformBuffer: GPUBuffer;
  view: GPUTextureView;
};
