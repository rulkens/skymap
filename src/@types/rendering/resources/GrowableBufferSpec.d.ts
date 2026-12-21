/** A storage buffer that starts at `bytes` and grows (`ensureBufferBytes`) when a draw needs more. */
export type GrowableBufferSpec = {
  readonly kind: 'growableBuffer';
  readonly label: string;
  readonly bytes: number;
};
