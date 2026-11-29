/** Where one baked cell file stands: fetched only once a view first shows it, and `missing` in a
 * checkout without the local-only bake (the page then says so, quietly). */
export type CellAssetState = {
  readonly status: 'idle' | 'loading' | 'ready' | 'missing' | 'error';
  /** The message the page shows when `status` is `error`. */
  readonly error: string | null;
};
