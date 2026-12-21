import type { FieldLayout } from './FieldLayout';

/**
 * A WGSL struct laid out for one address space. `V` is the value object `writeUniforms` takes,
 * carried as a phantom so the generated `.d.ts` can type a shader's structs without runtime cost.
 */
export type StructLayout<V = unknown> = {
  /** Bytes; also the element stride of an `array<Struct>`. */
  readonly size: number;
  readonly align: number;
  readonly fields: Readonly<Record<string, FieldLayout>>;
  readonly _values?: V;
};
