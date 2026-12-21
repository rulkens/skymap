import type { StorageBufferOptions } from './StorageBufferOptions';

/** What a resizable `storageBuffer` takes: its named uses and the first allocation (the contents arrive with the data). */
export type ResizableStorageOptions = Omit<StorageBufferOptions, 'initial'> & {
  readonly resizable: true;
  readonly initialBytes?: number;
};
