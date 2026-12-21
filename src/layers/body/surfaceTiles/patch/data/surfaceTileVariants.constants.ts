import type { SurfaceTileVariant } from '../@types/SurfaceTileVariant';
import FRAGMENT_BARE from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentBare.wesl?static';
import FRAGMENT_EARTH from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentEarth.wesl?static';
import { SURFACE_TILE_BARE_LAYOUT } from '../render/layouts/surfaceTileBareLayout';
import { SURFACE_TILE_EARTH_LAYOUT } from '../render/layouts/surfaceTileEarthLayout';
import { SURFACE_TILE_BARE_BINDINGS } from './surfaceTileBareBindings.constants';
import { SURFACE_TILE_EARTH_BINDINGS } from './surfaceTileEarthBindings.constants';

/**
 * One fragment variant per `surfaceEffectsKey`, with the fragment-only bindings it declares.
 * Bindings 0/1/2/4 are shared with the vertex stage and every variant; 8 stays a hole (the base
 * globe's normal map). A registry row whose key is missing here fails a test.
 */
export const SURFACE_TILE_VARIANTS: Readonly<Record<string, SurfaceTileVariant>> = {
  '': {
    name: 'bare',
    fragment: FRAGMENT_BARE,
    bindings: SURFACE_TILE_BARE_BINDINGS,
    layout: SURFACE_TILE_BARE_LAYOUT,
  },
  'cloudShadows+materialMap+nightLights': {
    name: 'earth',
    fragment: FRAGMENT_EARTH,
    bindings: SURFACE_TILE_EARTH_BINDINGS,
    layout: SURFACE_TILE_EARTH_LAYOUT,
  },
};
