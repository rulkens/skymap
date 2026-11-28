import type { EyeGeometry } from '../@types/geometry/EyeGeometry';
import type { EyeRetinaMaterial } from '../@types/EyeRetinaMaterial';
import { oraSerrataZMm } from './mesh/oraSerrataZMm';

/** The retina maps' placement and decode, relief included, as the overrides of
 * shaders/eye/retina.wesl, for every pipeline that shades the fundus from them: the retina's own,
 * the OCT patch top and the clear tissues that see it refracted. */
export function retinaMapConstants(
  material: EyeRetinaMaterial,
  surfaces: EyeGeometry['surfaces'],
): Record<string, number> {
  const [albedoR, albedoG, albedoB] = material.albedoScale;
  return {
    ALBEDO_SCALE_R: albedoR,
    ALBEDO_SCALE_G: albedoG,
    ALBEDO_SCALE_B: albedoB,
    DEPTH_MAX: material.dMax,
    NORMAL_SCALE: material.normalScale,
    OXY_R: material.oxy[0],
    OXY_G: material.oxy[1],
    OXY_B: material.oxy[2],
    DEOXY_R: material.deoxy[0],
    DEOXY_G: material.deoxy[1],
    DEOXY_B: material.deoxy[2],
    CENTRE_Z_MM: material.centreZMm,
    EDGE_PSI_RAD: (material.edgePsiDeg * Math.PI) / 180,
    ORA_Z_MM: oraSerrataZMm(surfaces),
  };
}
