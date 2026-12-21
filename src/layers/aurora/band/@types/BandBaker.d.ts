import type { AuroraBand } from './AuroraBand';
import type { BandSeed } from './BandSeed';

/** Bakes a seed into a new band on the GPU; resolves once the GPU has finished it. The caller
 *  owns the band. */
export type BandBaker = (seed: BandSeed) => Promise<AuroraBand>;
