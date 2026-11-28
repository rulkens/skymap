/** What a frame's passes took on the GPU, ms; null where the device cannot time or has no reading yet. */
export type PassTimes = {
  readonly eyeAverage: number | null;
  readonly eyeLast: number | null;
  readonly presentAverage: number | null;
  /** Null too while bloom is off. */
  readonly bloomAverage: number | null;
};
