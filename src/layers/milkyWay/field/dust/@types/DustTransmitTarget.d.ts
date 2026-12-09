/**
 * DustTransmitTarget — the per-slice dust attenuations' target: one
 * three-layer array texture at the dust map's size. `view` spans the layers
 * (what the emission passes sample, and what bind-group caches key on);
 * `layers` are the single-layer views the transmit pass attaches, because a
 * multi-layer view cannot be a colour attachment.
 */
export type DustTransmitTarget = {
  readonly view: GPUTextureView;
  readonly layers: readonly GPUTextureView[];
};
