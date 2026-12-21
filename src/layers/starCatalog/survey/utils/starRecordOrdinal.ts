import type { StarCatalogId } from '../../@types/StarCatalogId';
import { recordOrdinal } from '../../../../utils/octree/recordOrdinal';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import { starPoolLayout } from './starPoolLayout';

/** A pool-absolute record index (a pick's) as the catalog ordinal, against the slots as the last pick drew them. */
export function starRecordOrdinal(
  { resources }: StarCatalogRenderer,
  source: StarCatalogId,
  poolIndex: number,
): number | null {
  const entry = resources.sources.get(source);
  if (entry === undefined || !Number.isInteger(poolIndex) || poolIndex < 0) return null;
  return recordOrdinal(
    starPoolLayout(entry),
    entry.pickSlotChunks.map((chunk) => chunk?.ref ?? null),
    poolIndex,
  );
}
