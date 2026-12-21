/**
 * One field of a WGSL struct as the `?static` import reports it: byte `offset` from the struct
 * start, WGSL `type` text, byte `size`. Arrays repeat one `element` (offset 0) every `stride`.
 */
export type FieldLayout = {
  readonly offset: number;
  readonly type: string;
  readonly size: number;
} & (
  | { readonly kind: 'scalar'; readonly scalar: 'f32' | 'i32' | 'u32' }
  | {
      readonly kind: 'vec';
      readonly scalar: 'f32' | 'i32' | 'u32';
      readonly lanes: 2 | 3 | 4;
    }
  | {
      readonly kind: 'mat';
      readonly cols: 2 | 3 | 4;
      readonly rows: 2 | 3 | 4;
      /** Bytes between columns: a mat3x3 pads each column to 16. */
      readonly colStride: number;
    }
  | {
      readonly kind: 'array';
      readonly count: number;
      readonly stride: number;
      readonly element: FieldLayout;
    }
  | { readonly kind: 'struct'; readonly fields: Readonly<Record<string, FieldLayout>> }
);
