/**
 * ExtinctionSettings — the `settings.extinction` cluster. Core, not the dust Layer's, because the
 * star consumers read it too and Layers never read each other's slices.
 */
export type ExtinctionSettings = {
  /** CCM89's R_V; each consumer packs `extinctionKRgb(rv)` into its own uniform. */
  readonly rv: number;
};
