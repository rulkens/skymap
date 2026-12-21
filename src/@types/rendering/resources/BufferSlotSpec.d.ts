/**
 * A buffer whose size is known only when its data arrives (a committed asset, a grown instance
 * set). `usage` excludes COPY_DST, which every slot function adds. `initialBytes` is the first
 * allocation of `ensureBufferBytes`.
 */
export type BufferSlotSpec = {
  readonly kind: 'bufferSlot';
  readonly label: string;
  readonly usage: GPUBufferUsageFlags;
  readonly initialBytes?: number;
};
