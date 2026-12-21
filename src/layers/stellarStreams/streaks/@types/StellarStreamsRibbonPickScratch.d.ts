/** The ribbon pick's uniform words, as f32 and u32 views of one buffer (pickBase is a u32). */
export type StellarStreamsRibbonPickScratch = {
  readonly f32: Float32Array;
  readonly u32: Uint32Array;
};
