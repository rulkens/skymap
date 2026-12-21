/** The oval's band along one azimuth of its chart (`OvalFrame`): where it sits, how wide it is and
 *  how strong. A sector the band does not reach has `peak` 0 and NaN for the other two. */
export type OvalBandSector = {
  /** Probability-weighted mean distance from the oval's centre, km. */
  readonly ridgeKm: number;
  /** Probability-weighted standard deviation about the ridge, km. */
  readonly widthKm: number;
  /** Highest probability along the azimuth, 0..1. */
  readonly peak: number;
};
