import type { SurfaceTileVariant } from '../@types/SurfaceTileVariant';
import FRAGMENT_BARE from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentBare.wesl?static';
import FRAGMENT_EARTH from '../../../../../services/gpu/shaders/bodies/surfaceTile/fragmentEarth.wesl?static';
import { SURFACE_TILE_BARE_LAYOUT } from '../render/layouts/surfaceTileBareLayout';
import { SURFACE_TILE_EARTH_LAYOUT } from '../render/layouts/surfaceTileEarthLayout';

/**
 * One fragment variant per `surfaceEffectsKey`; binding 8 stays a hole (the base globe's normal
 * map). A registry row whose key is missing here fails a test.
 */
export const SURFACE_TILE_VARIANTS: Readonly<Record<string, SurfaceTileVariant>> = {
  '': {
    name: 'bare',
    fragment: FRAGMENT_BARE,
    layout: SURFACE_TILE_BARE_LAYOUT,
  },
  'cloudShadows+materialMap+nightLights': {
    name: 'earth',
    fragment: FRAGMENT_EARTH,
    layout: SURFACE_TILE_EARTH_LAYOUT,
  },
};
