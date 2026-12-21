import type { MeshStreamName } from './MeshStreamName';

/** What `meshBuffers` takes: the streams the caller has, under their names, plus the indices. */
export type MeshArrays<K extends MeshStreamName = never> = {
  readonly [P in K]: Float32Array;
} & { readonly indices: Uint16Array | Uint32Array };
