import type { StarCatalogId } from '../../@types/StarCatalogId';
import { poolRecordIndex } from '../../../../utils/octree/poolRecordIndex';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';
import { starPoolLayout } from './starPoolLayout';

/** A catalog ordinal as its pool-absolute record index, against the slots as they hold chunks now. */
export function starPoolRecordIndex(
  surveys: StarSurveyLedger,
  source: StarCatalogId,
  ordinal: number,
): number | null {
  const entry = surveys.get(source);
  if (entry === undefined || !Number.isInteger(ordinal) || ordinal < 0) return null;
  return poolRecordIndex(
    starPoolLayout(entry),
    entry.slotChunks.map((chunk) => chunk?.ref ?? null),
    ordinal,
  );
}
