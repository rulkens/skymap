import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeRetinaMaterial } from '../@types/EyeRetinaMaterial';
import { meshBounds } from './mesh/meshBounds';
import { retinaMapConstants } from './retinaMapConstants';

/** The overrides of a pipeline that links shaders/eye/refraction.wesl: the retina maps and their
 * relief, and the retina as the ellipsoid its traces end on, fitted to the mesh round the map's
 * centre: its equatorial radius and its back pole, which it meets within 5 um over the central 15
 * degrees (semi-axes 0, which no ray meets, without a retina). */
export function refractionConstants(
  material: EyeRetinaMaterial,
  surfaces: EyeGeometry['surfaces'],
): Record<string, number> {
  const maps = { ...retinaMapConstants(material, surfaces), NORMAL_SCALE: material.normalScale };
  if (surfaces.retina.length === 0)
    return { ...maps, RETINA_RADIUS_MM: 0, RETINA_HALF_DEPTH_MM: 0 };
  const [min, max] = meshBounds(surfaces.retina);
  return {
    ...maps,
    RETINA_RADIUS_MM: 0.5 * (max[0] - min[0]),
    RETINA_HALF_DEPTH_MM: material.centreZMm - min[2],
  };
}
