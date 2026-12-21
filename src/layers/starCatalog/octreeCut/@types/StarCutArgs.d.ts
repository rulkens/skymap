import type { Octree } from '../../../../@types/octree/Octree';

/** What a source's pool-sized buffers need beyond its id: the index and the chunk slots. */
export type StarCutArgs = {
  readonly octree: Octree<{ readonly count: number }>;
  readonly slots: number;
};
