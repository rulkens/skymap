import type { DiscGeometry } from '../../../famous-curator/@types/trace/DiscGeometry';

/** The disc found in the working image, before the galaxy's type decides which centre to report. */
export type DiscOutline = {
  /** Centred on the nucleus. */
  readonly disc: DiscGeometry;
  readonly outerCentre: readonly [number, number];
  readonly confidence: number;
};
