import type { GalaxyDiscFinding } from './GalaxyDiscFinding';

/** The worker's answer: the finding in pixels of the `width` it resampled the photo to. */
export type DiscFinderReply =
  | { readonly finding: GalaxyDiscFinding; readonly width: number }
  | { readonly error: string };
