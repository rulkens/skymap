import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import { meshBounds } from './mesh/meshBounds';

/** The overrides that place the lens as an ellipsoid round the optical axis, mm: the lens mesh's
 * bounds, for the lens surface (lensFragment.wesl) and its cut section (cutFaceFragment.wesl)
 * alike. None without a lens mesh, so the shaders' defaults stand. */
export function lensEllipsoidConstants(surfaces: EyeGeometry['surfaces']): Record<string, number> {
  if (surfaces.lens.length === 0) return {};
  const [min, max] = meshBounds(surfaces.lens);
  return {
    LENS_CENTRE_Z: 0.5 * (min[2] + max[2]),
    LENS_RADIUS: 0.5 * (max[0] - min[0]),
    LENS_HALF_THICKNESS: 0.5 * (max[2] - min[2]),
  };
}
