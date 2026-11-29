import type { GlbDocument } from './GlbDocument';

/** A GLB split into its JSON document and its binary chunk (`readGlbChunks`). */
export type GlbChunks = {
  readonly doc: GlbDocument;
  readonly bin: Uint8Array;
};
