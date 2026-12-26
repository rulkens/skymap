import type { BarCandidate } from './BarCandidate';
import type { DiscOutline } from './DiscOutline';
import type { GalaxyMeasures } from './GalaxyMeasures';

/** `analyseGalaxy`'s result; positions in the working image, `scale` input pixels per pixel. */
export type GalaxyAnalysis = {
  readonly scale: number;
  readonly outline: DiscOutline;
  readonly bar: BarCandidate;
  readonly measures: GalaxyMeasures;
};
