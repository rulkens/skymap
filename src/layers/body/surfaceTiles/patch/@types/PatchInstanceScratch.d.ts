import type { PatchInstanceColumns } from './PatchInstanceColumns';

/** The CPU staging for `capacity` patches: the field columns and the packed bytes of the GPU records. */
export type PatchInstanceScratch = {
  readonly capacity: number;
  readonly columns: PatchInstanceColumns;
  readonly bytes: Float32Array;
};
