import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';

/** Freeze which chunk each slot holds as the pick draw sees it: a readback names what was drawn, not what landed since. */
export function snapshotStarPickSlots({ resources }: StarCatalogRenderer): void {
  for (const entry of resources.sources.values()) {
    entry.slotChunks.forEach((chunk, slot) => (entry.pickSlotChunks[slot] = chunk));
  }
}
