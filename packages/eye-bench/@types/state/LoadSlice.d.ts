/** Whether the model, maps and GPU are ready to draw. */
export type LoadSlice = {
  readonly status: 'idle' | 'loading' | 'ready' | 'error';
  /** The message the page shows when `status` is `error`. */
  readonly error: string | null;
};
