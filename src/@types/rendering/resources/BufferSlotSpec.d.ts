/**
 * A buffer whose size is known only when its data arrives (a committed asset, a grown instance
 * set); materialises to `{ current: GPUBuffer | null }`. Pick it over `storageBuffer` or
 * `vertexBuffer`, which are fixed-size. Only `ensureBufferBytes`, `setBufferData` and `clearBuffer`
 * change `current`. `usage` excludes COPY_DST, which they add; `initialBytes` is the first allocation.
 */
export type BufferSlotSpec = {
  readonly kind: 'bufferSlot';
  readonly label: string;
  readonly usage: GPUBufferUsageFlags;
  readonly initialBytes?: number;
};
