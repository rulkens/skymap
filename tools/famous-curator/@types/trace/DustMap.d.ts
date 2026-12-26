import type { GalaxyDustColumnMap } from '../../../@types/galaxyStructure/GalaxyDustColumnMap';

/** A column map with the extractor's coverage mask, 1 where the pixel was measured. */
export type DustMap = GalaxyDustColumnMap & {
  readonly coverage: Uint8Array;
};
