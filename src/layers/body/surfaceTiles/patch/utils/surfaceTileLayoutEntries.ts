import { SURFACE_TILE_FRAGMENT_LAYOUT_ENTRIES } from '../data/surfaceTileFragmentLayoutEntries';
import { SURFACE_TILE_SHARED_LAYOUT_ENTRIES } from '../data/surfaceTileSharedLayoutEntries';

/** The vertex-shared entries plus one fragment entry per binding a variant declares. */
export function surfaceTileLayoutEntries(bindings: readonly number[]): GPUBindGroupLayoutEntry[] {
  return [
    ...SURFACE_TILE_SHARED_LAYOUT_ENTRIES,
    ...bindings.map((binding) => SURFACE_TILE_FRAGMENT_LAYOUT_ENTRIES[binding]!),
  ];
}
