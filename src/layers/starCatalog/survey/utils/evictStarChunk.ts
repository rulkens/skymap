import type { StarCatalogId } from '../../@types/StarCatalogId';
import { evictStarCutChunk } from '../../octreeCut/utils/evictStarCutChunk';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import { starChunkHost } from './starChunkHost';

/** Mark a slot's roots unresident and empty it; nothing for a slot that holds no chunk. */
export function evictStarChunk(
  { device, resources }: StarCatalogRenderer,
  source: StarCatalogId,
  slot: number,
  hostSlot: number | null,
): void {
  const entry = resources.sources.get(source);
  const chunk = entry?.slotChunks[slot] ?? null;
  if (entry === undefined || chunk === null) return;
  evictStarCutChunk(device, entry, slot, chunk, starChunkHost(entry, hostSlot));
  entry.slotChunks[slot] = null;
}
