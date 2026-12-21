/**
 * A uniform buffer of `bytes` bytes, written by queue each frame. With `slots` it is one buffer of
 * `slots` 256-byte strides (`bytes` <= 256): a capture sweep's several draws before one submit
 * each write and bind their own slot (`UNIFORM_SLOT_STRIDE * slot`), so none sees the last write.
 */
export type UniformBufferSpec = {
  readonly kind: 'uniformBuffer';
  readonly label: string;
  readonly bytes: number;
  readonly slots?: number;
};
