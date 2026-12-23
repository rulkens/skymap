import type { BarCandidate } from './BarCandidate';
import type { BulgeFit } from './BulgeFit';
import type { DiscFinderImage } from './DiscFinderImage';
import type { DiscOutline } from './DiscOutline';
import type { GalaxyMeasures } from './GalaxyMeasures';

/** `analyseGalaxy`'s result; positions in the working image, `scale` input pixels per pixel. */
export type GalaxyAnalysis = {
  readonly clean: DiscFinderImage;
  readonly scale: number;
  readonly outline: DiscOutline;
  readonly bulge: BulgeFit;
  readonly bar: BarCandidate;
  readonly measures: GalaxyMeasures;
};
