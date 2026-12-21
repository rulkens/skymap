/**
 * A uniform buffer of `bytes` bytes, materialised to a `GPUBuffer`. `writeUniformBuffer(device,
 * buffer, LAYOUT, values, offset?)` packs and uploads it through its own per-layout staging array,
 * so a Def declares no `scratch` beside it. With `slots` it is one buffer of `slots` 256-byte strides
 * (`bytes` <= 256): a capture sweep's several draws before one submit each write and bind their own
 * slot (`UNIFORM_SLOT_STRIDE * slot`), so none sees the last write.
 */
export type UniformBufferSpec = {
  readonly kind: 'uniformBuffer';
  readonly label: string;
  readonly bytes: number;
  readonly slots?: number;
  /** Written once at creation (fixed values, packed by `uniformBytes`); absent for a buffer a draw fills. */
  readonly initial?: ArrayBufferView;
};
