/** A linear score over `galaxyFeatures`, standardised by `mean` and `scale`. */
export type LogisticWeights = {
  readonly mean: readonly number[];
  readonly scale: readonly number[];
  /** One row per class: bias first, then one weight per feature. */
  readonly rows: readonly (readonly number[])[];
};
