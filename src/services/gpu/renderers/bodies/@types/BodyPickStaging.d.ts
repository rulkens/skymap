/** CPU scratch the point instances are packed into before upload; `bytes` is replaced when a batch outgrows it. */
export type BodyPickStaging = {
  bytes: ArrayBuffer;
  f32: Float32Array;
  u32: Uint32Array;
};
