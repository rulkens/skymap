import type { OctreeCutSourceInput } from '../../../../@types/octree/OctreeCutSourceInput';
import type { Ready } from '../../../../@types/rendering/Ready';
import type { StarCatalogDef } from '../../survey/@types/StarCatalogDef';
import type { StarSourceGpu } from '../../survey/@types/StarSourceGpu';
import type { StarSurveyEntry } from '../../survey/@types/StarSurveyEntry';
import type { StarSurveyLedger } from '../../survey/@types/StarSurveyLedger';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCutInputs } from '../@types/StarCutInputs';

/** The cut's source rows that have a catalog uploaded, with its ledger entry and buffers. */
export function starCutSources(
  { resources }: Ready<StarCatalogDef>,
  surveys: StarSurveyLedger,
  inputs: StarCutInputs,
): { row: OctreeCutSourceInput; entry: StarSurveyEntry; gpu: StarSourceGpu }[] {
  const rows: readonly (OctreeCutSourceInput & { readonly source: StarCatalogId })[] =
    inputs.cut.sources;
  return rows.flatMap((row) => {
    const entry = surveys.get(row.source);
    const gpu = resources.sources.cache.get(row.source);
    return entry === undefined || gpu === undefined ? [] : [{ row, entry, gpu }];
  });
}
