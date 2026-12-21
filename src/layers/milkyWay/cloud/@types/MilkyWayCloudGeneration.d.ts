import type { MilkyWayCloudBuffers } from './MilkyWayCloudBuffers';

/**
 * Where the cloud's current generation lands: the one mutable record of the Milky Way cloud,
 * changed only by `reconcileMilkyWayCloud` and `releaseMilkyWayCloud`. `buffers` is null until the
 * first generation lands (a draw before then records nothing).
 */
export type MilkyWayCloudGeneration = {
  buffers: MilkyWayCloudBuffers | null;
  /** The starCount `buffers` were generated with; the generator is the one place that fact is true. */
  starCount: number;
  /** A generation job is running (compile included); the planner votes `loading`. Stays set if the compile failed, as the old wait did. */
  inFlight: boolean;
  /** Released: a job landing now frees its buffers instead of installing them. */
  released: boolean;
};
