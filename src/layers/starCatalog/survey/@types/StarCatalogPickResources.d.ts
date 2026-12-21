import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { OctreeCutDraw } from '../../../../@types/octree/OctreeCutDraw';

/**
 * What the pick renderer shares with the visual star renderer: each source's records bind
 * group, and the frame cut's leaf list. The lookups are live functions: a tier
 * swap unloads and reloads a source.
 */
export type StarCatalogPickResources = {
  /** Pool-sized (index records, then each chunk slot's); `null` when the source has no catalog. */
  recordsBindGroup(source: StarCatalogId): GPUBindGroup | null;
  /** The frame cut's leaf list; `null` until a frame has cut the source. */
  leafDraw(source: StarCatalogId): OctreeCutDraw | null;
};
