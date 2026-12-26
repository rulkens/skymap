/** What a fixed `storageBuffer` takes beyond its size: its named uses and static contents. */
export type StorageBufferOptions = {
  readonly indirect?: boolean;
  readonly vertex?: boolean;
  readonly copySource?: boolean;
  readonly initial?: ArrayBufferView;
};
