/** The identity-bearing inputs every bind group in this module is built against. */
export type FieldBindGroupResources = {
  readonly fieldComps: GPUBuffer;
  readonly hiiComps: GPUBuffer;
  readonly dustMap: GPUTextureView;
  /** The array view over every dust transmit layer. */
  readonly dustTransmit: GPUTextureView;
};
