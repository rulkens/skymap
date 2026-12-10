import type { AgentLane } from '../AgentLane';

/** A sim buffer whose size scales with the grid or the lane length. */
export type SimBufferKey =
  | 'depositA'
  | 'depositB'
  | 'trace'
  | AgentLane['buffer']
  | 'densities'
  | 'sortDest'
  | 'laneScratch'
  | 'bucketCounts';
