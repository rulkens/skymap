/**
 * A `ResizableBufferSpec` on the GPU. `current` is null until `setBufferData` or `ensureBufferBytes`
 * sizes it and after `clearBuffer`; only those three change it, so read it at use, never keep it.
 */
export type BufferSlot = {
  readonly label: string;
  readonly usage: GPUBufferUsageFlags;
  readonly initialBytes: number;
  current: GPUBuffer | null;
  /** What the caller last wrote into `current`, kept so an unchanged write is skipped; null after `clearBuffer`. Its shape is the caller's. */
  uploaded: object | null;
};
