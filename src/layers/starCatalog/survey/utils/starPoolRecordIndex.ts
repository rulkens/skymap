import type { StarCatalogId } from '../../@types/StarCatalogId';
import { poolRecordIndex } from '../../../../utils/octree/poolRecordIndex';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import { starPoolLayout } from './starPoolLayout';

/** A catalog ordinal as its pool-absolute record index, against the slots as they hold chunks now. */
export function starPoolRecordIndex(
  { resources }: StarCatalogRenderer,
  source: StarCatalogId,
  ordinal: number,
): number | null {
  const entry = resources.sources.get(source);
  if (entry === undefined || !Number.isInteger(ordinal) || ordinal < 0) return null;
  return poolRecordIndex(
    starPoolLayout(entry),
    entry.slotChunks.map((chunk) => chunk?.ref ?? null),
    ordinal,
  );
}
