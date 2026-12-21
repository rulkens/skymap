import { SURFACE_TILE_FRAGMENT_LAYOUT_ENTRIES } from '../data/surfaceTileFragmentLayoutEntries.constants';
import { SURFACE_TILE_SHARED_LAYOUT_ENTRIES } from '../data/surfaceTileSharedLayoutEntries.constants';

/** The vertex-shared entries plus one fragment entry per binding a variant declares. */
export function surfaceTileLayoutEntries(bindings: readonly number[]): GPUBindGroupLayoutEntry[] {
  return [
    ...SURFACE_TILE_SHARED_LAYOUT_ENTRIES,
    ...bindings.map((binding) => SURFACE_TILE_FRAGMENT_LAYOUT_ENTRIES[binding]!),
  ];
}
