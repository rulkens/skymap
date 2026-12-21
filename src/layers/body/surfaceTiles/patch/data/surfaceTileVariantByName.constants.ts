import type { SurfaceTileVariant } from '../@types/SurfaceTileVariant';
import type { SurfaceTileVariantName } from '../@types/SurfaceTileVariantName';
import { SURFACE_TILE_VARIANTS } from './surfaceTileVariants.constants';

export const SURFACE_TILE_VARIANT_BY_NAME = Object.fromEntries(
  Object.values(SURFACE_TILE_VARIANTS).map((variant) => [variant.name, variant]),
) as Readonly<Record<SurfaceTileVariantName, SurfaceTileVariant>>;
