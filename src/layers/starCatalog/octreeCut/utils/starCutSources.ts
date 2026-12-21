import type { OctreeCutSourceInput } from '../../../../@types/octree/OctreeCutSourceInput';
import type { Ready } from '../../../../@types/rendering/Ready';
import type { StarCatalogDef } from '../../survey/@types/StarCatalogDef';
import type { StarSourceGpu } from '../../survey/@types/StarSourceGpu';
import type { StarCatalogId } from '../../@types/StarCatalogId';
import type { StarCutInputs } from '../@types/StarCutInputs';

/** The cut's source rows that have a catalog uploaded. */
export function starCutSources(
  { resources }: Ready<StarCatalogDef>,
  inputs: StarCutInputs,
): { row: OctreeCutSourceInput; entry: StarSourceGpu }[] {
  const rows: readonly (OctreeCutSourceInput & { readonly source: StarCatalogId })[] =
    inputs.cut.sources;
  return rows.flatMap((row) => {
    const entry = resources.sources.get(row.source);
    return entry === undefined ? [] : [{ row, entry }];
  });
}
