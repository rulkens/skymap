import type { StarCatalogId } from '../../@types/StarCatalogId';
import { evictStarCutChunk } from '../../octreeCut/utils/evictStarCutChunk';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';
import { starChunkHost } from './starChunkHost';

/** Mark a slot's roots unresident and empty it; nothing for a slot that holds no chunk. */
export function evictStarChunk(
  { device, resources }: StarCatalogRenderer,
  surveys: StarSurveyLedger,
  source: StarCatalogId,
  slot: number,
  hostSlot: number | null,
): void {
  const entry = surveys.get(source);
  const gpu = resources.sources.cache.get(source);
  const chunk = entry?.slotChunks[slot] ?? null;
  if (entry === undefined || gpu === undefined || chunk === null) return;
  evictStarCutChunk(device, gpu, slot, chunk, starChunkHost(entry, hostSlot));
  entry.slotChunks[slot] = null;
}
