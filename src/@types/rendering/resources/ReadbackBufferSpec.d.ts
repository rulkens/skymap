/** A CPU-readable staging buffer (`COPY_DST | MAP_READ`): a copy lands in it, a job maps it. Size only, no other usage. */
export type ReadbackBufferSpec = {
  readonly kind: 'readbackBuffer';
  readonly label: string;
  readonly bytes: number;
};
