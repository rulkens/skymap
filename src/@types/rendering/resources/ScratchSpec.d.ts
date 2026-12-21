/** A CPU-side `Float32Array` of `bytes` bytes that `writeUniforms` fills before a `writeBuffer`; allocated once per renderer, never per call. */
export type ScratchSpec = {
  readonly kind: 'scratch';
  readonly label: string;
  readonly bytes: number;
};
