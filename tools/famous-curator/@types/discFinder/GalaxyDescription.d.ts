import type { GalaxyAnalysis } from './GalaxyAnalysis';

/** A photo measured twice: as given, for the disc; then standardised, for what is judged. */
export type GalaxyDescription = {
  readonly photo: GalaxyAnalysis;
  readonly standard: GalaxyAnalysis;
  /** `galaxyFeatures` of the standard frame. */
  readonly features: readonly number[];
};
