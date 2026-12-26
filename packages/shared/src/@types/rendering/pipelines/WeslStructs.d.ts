import type { StructLayout } from './StructLayout';

/** The layouts of one struct bound in a linked shader: one per address space it is bound in. */
export type WeslStructs<V = unknown> = {
  readonly uniform?: StructLayout<V>;
  readonly storage?: StructLayout<V>;
};
