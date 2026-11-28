import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeRetinaMaterial } from '../@types/EyeRetinaMaterial';
import { meshBounds } from './mesh/meshBounds';
import { retinaMapConstants } from './retinaMapConstants';

/** The overrides of a pipeline that links shaders/eye/refraction.wesl: the retina maps, and the
 * retina as the sphere its traces end on, round the map's centre with the mesh's equatorial
 * radius (0, which no ray meets, without a retina). */
export function refractionConstants(
  material: EyeRetinaMaterial,
  surfaces: EyeGeometry['surfaces'],
): Record<string, number> {
  const retina = surfaces.retina;
  const [min, max] = retina.length > 0 ? meshBounds(retina) : [[0], [0]];
  return {
    ...retinaMapConstants(material, surfaces),
    RETINA_RADIUS_MM: 0.5 * (max[0]! - min[0]!),
  };
}
