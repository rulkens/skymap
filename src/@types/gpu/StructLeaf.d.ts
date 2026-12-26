/** One numeric leaf of a struct while `compileStructWriter` flattens it; `kind` as in `StructWriterOps`. */
export type StructLeaf = {
  kind: number;
  word: number;
  lanes: number;
  rows: number;
  colWords: number;
  path: (string | number)[];
};
