/** A buffer whose size is known only once its data arrives (a committed asset, a grown instance set). */
export type DynamicBufferSpec = {
  readonly kind: 'dynamicBuffer';
  readonly label: string;
  readonly usage: GPUBufferUsageFlags;
};
