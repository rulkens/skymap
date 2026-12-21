/**
 * A storage buffer that starts at `bytes` and grows (`ensureBufferBytes`) when a draw needs more.
 * `extraUsage` adds flags such as VERTEX for an instance buffer.
 */
export type GrowableBufferSpec = {
  readonly kind: 'growableBuffer';
  readonly label: string;
  readonly bytes: number;
  readonly extraUsage?: GPUBufferUsageFlags;
};
