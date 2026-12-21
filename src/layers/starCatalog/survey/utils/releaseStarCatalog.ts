import { releaseResources } from '../../../../services/gpu/resources/releaseResources';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCatalogRenderer } from '../@types/StarCatalogRenderer';
import type { StarSurveyLedger } from '../@types/StarSurveyLedger';

/** Destroy a source's GPU buffers (records, cut live and capture) and its ledger; a later upload builds them afresh. */
export function releaseStarCatalog(
  { resources }: StarCatalogRenderer,
  surveys: StarSurveyLedger,
  source: StarCatalogId,
): void {
  releaseResources(resources.sources, source);
  releaseResources(resources.captureCuts, source);
  surveys.delete(source);
}
