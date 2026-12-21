/** The dot bind group and the depth view it was built over; stale when the view changes. */
export type SatelliteBindGroupCacheEntry = {
  readonly depthView: GPUTextureView;
  readonly group: GPUBindGroup;
};
