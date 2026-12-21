import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarSurveyEntry } from './StarSurveyEntry';

/** Every committed survey catalog's CPU ledger; set by the pool host's upload, deleted by its release. */
export type StarSurveyLedger = Map<StarCatalogId, StarSurveyEntry>;
