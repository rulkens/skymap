/** A storage buffer of `bytes` bytes, written by queue or by compute. */
export type StorageBufferSpec = {
  readonly kind: 'storageBuffer';
  readonly label: string;
  readonly bytes: number;
  /** Written once at creation (a static table); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
