import type { GalaxyDiscFinding } from './GalaxyDiscFinding';

/** Where the "Find disc" action of one galaxy stands. */
export type DiscProposalState =
  | { readonly status: 'idle' | 'finding' | 'error' }
  | { readonly status: 'done'; readonly finding: GalaxyDiscFinding };
