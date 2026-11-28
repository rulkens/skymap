/** The model eye's smooth retina, an ellipsoid of revolution about the optical axis (mirrors
 *  packages/eye-bench/scripts/retinaMapGeometry.py, Atchison): the surface the retina maps and the
 *  relief are laid on, its back pole the map's fovea. Millimetres in the eye frame. */
export const RETINA_SEMI_AXIS_EQ_MM = (11.4 + 11.18) / 2;
export const RETINA_SEMI_AXIS_Z_MM = 10.04;
export const RETINA_POLE_Z_MM = -23.0;
export const RETINA_CENTRE_Z_MM = RETINA_POLE_Z_MM + RETINA_SEMI_AXIS_Z_MM;
