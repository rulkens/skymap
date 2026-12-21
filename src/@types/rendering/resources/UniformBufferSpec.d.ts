/** A uniform buffer of `bytes` bytes, written by queue each frame. */
export type UniformBufferSpec = {
  readonly kind: 'uniformBuffer';
  readonly label: string;
  readonly bytes: number;
};
