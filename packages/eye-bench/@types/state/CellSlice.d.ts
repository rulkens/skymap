/** Where the cell scene's data stands: fetched only once the scene is chosen, and `missing` in a
 * checkout without the local-only bake (the page then says so, quietly). */
export type CellSlice = {
  readonly status: 'idle' | 'loading' | 'ready' | 'missing' | 'error';
  /** The message the page shows when `status` is `error`. */
  readonly error: string | null;
};
