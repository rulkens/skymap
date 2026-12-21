import type { StructLayout } from '../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';

/** The value object `writeUniforms` takes for `L`, a shader's `structs.X.uniform`. */
export type UniformValues<L extends StructLayout> = L extends StructLayout<infer V> ? V : never;
