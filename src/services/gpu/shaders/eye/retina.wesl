// eye/retina.wesl — the retina's two maps, where a point falls on them and what they decode to,
// shared by the retina's own surface (retinaFragment.wesl) and the clear tissues' refracted view of
// it (refraction.wesl). The bake's projection: azimuthal equidistant about the ellipsoid centre from
// the back pole (-z); +x right and +y up seen from inside, v = 0 the top row.

import package::eye::light::diffuseIrradiance;
import package::eye::light::headlampIrradiance;
import package::eye::oraSerrata::ORA_ALBEDO;
import package::lib::math::PI;

@group(0) @binding(7) var retinaMaterialMap: texture_2d<f32>;
@group(0) @binding(8) var retinaReliefMap: texture_2d<f32>;

// Set per pipeline from eye/retina-material.json (`retinaMapConstants`), the bake's own numbers.
override ALBEDO_SCALE_R: f32 = 1.0;
override ALBEDO_SCALE_G: f32 = 1.0;
override ALBEDO_SCALE_B: f32 = 1.0;
override DEPTH_MAX: f32 = 1.0;
override OXY_R: f32 = 0.0;
override OXY_G: f32 = 0.0;
override OXY_B: f32 = 0.0;
override DEOXY_R: f32 = 0.0;
override DEOXY_G: f32 = 0.0;
override DEOXY_B: f32 = 0.0;
override CENTRE_Z_MM: f32 = 0.0;
override EDGE_PSI_RAD: f32 = 1.0;
// The ora serrata's seam, mm (`oraSerrataZMm`): in front of its scalloped edge this is pars plana.
override ORA_Z_MM: f32 = -9.0;

// Closer to the pole than this (mm off the axis), a point has no direction round it.
const AXIS_GUARD_MM: f32 = 1e-6;

// A point's place on the maps: `psi` its polar angle from the back pole, `around` its unit
// direction round the axis.
struct RetinaChart {
  uv: vec2<f32>,
  psi: f32,
  around: vec2<f32>,
};

fn retinaChart(point: vec3<f32>) -> RetinaChart {
  let fromCentre = point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM);
  let across = length(fromCentre.xy);
  let psi = atan2(across, -fromCentre.z);
  let around = select(fromCentre.xy / across, vec2<f32>(1.0, 0.0), across < AXIS_GUARD_MM);
  let uv = vec2<f32>(0.5) + 0.5 * (psi / EDGE_PSI_RAD) * vec2<f32>(around.x, -around.y);
  return RetinaChart(uv, psi, around);
}

// What the fundus reflects from its two texels (sRGB-decoded by the format; relief r: s = 1 artery,
// 0 vein), giving way to the ora's own by `share` (oraSerrata.wesl `retinaShare`).
fn retinaReflectance(material: vec4<f32>, relief: vec4<f32>, share: f32) -> vec3<f32> {
  let albedo = material.rgb * vec3<f32>(ALBEDO_SCALE_R, ALBEDO_SCALE_G, ALBEDO_SCALE_B);
  let absorbance = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), relief.r);
  return mix(ORA_ALBEDO, albedo * exp(-material.a * DEPTH_MAX * absorbance), share);
}

// The fundus's radiance: a measured reflectance, Lambertian, lit with no lobe of its own (the
// photo's material holds no gloss), facing `normal`; with the camera inside, by its lamp too.
fn retinaRadiance(point: vec3<f32>, normal: vec3<f32>, reflectance: vec3<f32>) -> vec3<f32> {
  return reflectance / PI * (diffuseIrradiance(point, normal, vec3<f32>(0.0)) + headlampIrradiance(point, normal));
}
