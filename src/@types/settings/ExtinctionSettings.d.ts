/**
 * ExtinctionSettings — the `settings.extinction` cluster. Core, not the dust Layer's, because the
 * star consumers read it too and Layers never read each other's slices.
 */
export type ExtinctionSettings = {
  /** CCM89's R_V; each consumer packs `stretchExtinctionChroma(dustExtinctionRgb(rv), redness)`. */
  readonly rv: number;
  /** The blue/red spread about green, as the Milky Way field's; 1 is physical. */
  readonly redness: number;
};
