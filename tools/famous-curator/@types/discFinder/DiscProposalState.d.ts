import type { GalaxyDiscFinding } from '../../../galaxy-renderer/@types/matcher/GalaxyDiscFinding';

/** Where the "Find disc" action of one galaxy stands. */
export type DiscProposalState =
  | { readonly status: 'idle' | 'finding' | 'error' }
  | { readonly status: 'done'; readonly finding: GalaxyDiscFinding };
