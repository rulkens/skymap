/** `eye/retina-material.json`, written by `npm run build-eye` from the retina bake's sidecar
 * (`retina_disc.json`): what `eye/retinaFragment.wesl` needs to map a point to the two retina
 * maps and decode them, so the shader's numbers ship with the textures they describe. */
export type EyeRetinaMaterial = {
  /** Linear albedo per channel at texel value 1 (the RGB is sRGB-coded albedo / scale). */
  readonly albedoScale: readonly [number, number, number];
  /** Vessel optical depth at alpha 1. */
  readonly dMax: number;
  /** Tangent normal x y at byte 255 (byte 128 is 0). */
  readonly normalScale: number;
  /** Absorbance per unit depth of oxygenated and deoxygenated vessel blood, R G B. */
  readonly oxy: readonly [number, number, number];
  readonly deoxy: readonly [number, number, number];
  /** The map's pole: the retina ellipsoid centre's z (mm), and the polar angle at the map rim. */
  readonly centreZMm: number;
  readonly edgePsiDeg: number;
};
