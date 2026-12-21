/**
 * A buffer whose size is known only when its data arrives (a committed asset, a grown instance
 * set); materialises to `{ current: GPUBuffer | null }`. `kind` is how the shader binds it, the
 * flags name any other use (`indirect`, `vertex`, `copySource`); COPY_DST is always added. Only
 * `ensureBufferBytes`, `setBufferData` and `clearBuffer` change `current`; `initialBytes` is the
 * first allocation.
 */
export type ResizableBufferSpec = {
  readonly kind: 'storageBuffer' | 'vertexBuffer' | 'uniformBuffer' | 'indexBuffer';
  readonly resizable: true;
  readonly initialBytes?: number;
  readonly indirect?: boolean;
  readonly vertex?: boolean;
  readonly copySource?: boolean;
};
