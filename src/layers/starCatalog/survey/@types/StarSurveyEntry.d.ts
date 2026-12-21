import type { OctreeChunk } from '../../../../@types/octree/OctreeChunk';
import type { Octree } from '../../../../@types/octree/Octree';
import type { StarCutFade } from '../../octreeCut/@types/StarCutFade';
import type { StarColumns } from './StarColumns';

/** One committed catalog's CPU ledger in the Layer runtime; its buffers are the renderer's `sources[id]`. */
export type StarSurveyEntry = {
  readonly octree: Octree<StarColumns>;
  /** Chunk slots in the pool; 0 when the index has no chunks. */
  readonly slots: number;
  /** The chunk each slot holds: the pick's pool index to ordinal map, and a host slot's rows. */
  readonly slotChunks: (OctreeChunk<StarColumns> | null)[];
  /** `slotChunks` at the last pick draw: a readback names what was drawn, not what landed since. */
  readonly pickSlotChunks: (OctreeChunk<StarColumns> | null)[];
  readonly live: StarCutFade;
  /** Set on the first capture: most sessions never bake a sky cubemap. */
  capture: StarCutFade | null;
};
