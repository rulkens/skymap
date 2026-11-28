// eye/retina.wesl — the retina's two maps, where a point falls on them and what they decode to,
// shared by the retina's own surface (retinaFragment.wesl) and the clear tissues' refracted view of
// it (refraction.wesl). The bake's projection: azimuthal equidistant about the ellipsoid centre from
// the back pole (-z); +x right and +y up seen from inside, v = 0 the top row. Round the fovea a
// third map, the capillary net's centrelines (`foveaCapillaries`), draws it sharp up close.

import package::eye::io::eye;
import package::eye::light::diffuseIrradiance;
import package::eye::light::headlampIrradiance;
import package::eye::oraSerrata::ORA_ALBEDO;
import package::eye::sclera::scleraSampler;
import package::lib::math::PI;

@group(0) @binding(7) var retinaMaterialMap: texture_2d<f32>;
@group(0) @binding(8) var retinaReliefMap: texture_2d<f32>;
// buildFoveaDetail.py's map: R, G the distance to the nearest superficial, deep capillary centreline
// over FOVEA_DIST_RANGE_UM; B the superficial line's flow share; A the local mean blood chord over
// FOVEA_MEAN_CHORD_RANGE_UM. The draw's own group, a 1-texel stand-in (no lines) until it lands.
@group(1) @binding(3) var foveaDetailMap: texture_2d<f32>;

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
// Blood absorbs 25 /mm in green [S, oxy-Hb at 540-560 nm in 150 g/L blood, Prahl, rounded], red
// and blue in the retina map's ratios; a capillary's blood half oxygenated [M].
const BLOOD_GREEN_PER_MM: f32 = 25.0;
const CAPILLARY_OXYGENATION: f32 = 0.5;
// The fovea map: a square this wide on the pit, its ranges, and a capillary's radius by its line's
// flow share, 5-9 um across [S, within the parafovea's 5-10 um], the deep plexus's the mid one
// (buildFoveaDetail.py, eyeFoveaDetail.parity.test.ts).
const FOVEA_DETAIL_SPAN_MM: f32 = 2.8;
const FOVEA_DIST_RANGE_UM: f32 = 20.0;
const FOVEA_MEAN_CHORD_RANGE_UM: f32 = 8.0;
const CAPILLARY_RADIUS_UM = vec2<f32>(2.5, 4.5);
// The net thins out over most of the scan's radius (1.4 mm at its nearest edge) [M]: the map round
// it has no capillaries at this scale, so a rim would draw a disc.
const FOVEA_EDGE_MM = vec2<f32>(0.45, 1.38);
// The net fades in as the footprint (|fwidth|, about 1.5 px) falls from 12 to 4 um, a capillary
// from under a pixel wide to about two, so far out it never shimmers; and as the camera comes
// within 8 to 3 mm, where the scan's 2.8 mm fill most of the view, so its edge never reads as a
// patch on the wider fundus. Both ramps are wide: wheeling in shows no step.
const CAPILLARY_FADE_UM = vec2<f32>(4.0, 12.0);
const CAPILLARY_NEAR_MM = vec2<f32>(3.0, 8.0);
// A third of the footprint is about half a pixel: the tube widens by that, its blood kept.
const PIXEL_SPREAD_SHARE: f32 = 1.0 / 3.0;
const UM_PER_MM: f32 = 1000.0;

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

// What blood lets through over `columnMm` of it, per channel.
fn bloodTransmittance(columnMm: f32) -> vec3<f32> {
  let relative = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), CAPILLARY_OXYGENATION);
  return exp(-BLOOD_GREEN_PER_MM * relative * columnMm);
}

// What the fovea's two capillary plexuses let through at `point` (`chart` its place), crossed on
// the way in and out: each line a tube, its chord of blood; within a pixel the tube widens with
// its blood kept, so a line thins out rather than shimmers. The local mean chord comes off, as the
// photo already holds the capillaries' mean blood: the net keeps the map's tone, so its fade shows
// no tone step. Exactly 1, and no read, where it is out of reach (a far view is unchanged).
fn foveaCapillaries(point: vec3<f32>, chart: RetinaChart, footprintMm: f32) -> vec3<f32> {
  let footprintUm = footprintMm * UM_PER_MM;
  let offPitMm = chart.psi * length(point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM));
  let weight = (1.0 - smoothstep(CAPILLARY_FADE_UM.x, CAPILLARY_FADE_UM.y, footprintUm))
    * (1.0 - smoothstep(CAPILLARY_NEAR_MM.x, CAPILLARY_NEAR_MM.y, length(point - eye.cameraPosMm)))
    * (1.0 - smoothstep(FOVEA_EDGE_MM.x, FOVEA_EDGE_MM.y, offPitMm));
  if (weight <= 0.0) {
    return vec3<f32>(1.0);
  }
  let uv = vec2<f32>(0.5) + offPitMm / FOVEA_DETAIL_SPAN_MM * vec2<f32>(chart.around.x, -chart.around.y);
  let texelUm = FOVEA_DETAIL_SPAN_MM * UM_PER_MM / f32(textureDimensions(foveaDetailMap).x);
  let lod = log2(max(footprintUm / (2.0 * texelUm), 1.0));
  let lines = textureSampleLevel(foveaDetailMap, scleraSampler, uv, lod);
  let distanceUm = lines.rg * FOVEA_DIST_RANGE_UM;
  let radiusUm = mix(vec2<f32>(CAPILLARY_RADIUS_UM.x), vec2<f32>(CAPILLARY_RADIUS_UM.y), vec2<f32>(lines.b, 0.5));
  let spreadUm = PIXEL_SPREAD_SHARE * footprintUm;
  let tubeSq = radiusUm * radiusUm + spreadUm * spreadUm;
  let chordUm = 2.0 * sqrt(max(tubeSq - distanceUm * distanceUm, vec2<f32>(0.0))) * radiusUm * radiusUm / tubeSq;
  let aboveMeanUm = chordUm.x + chordUm.y - lines.a * FOVEA_MEAN_CHORD_RANGE_UM;
  return bloodTransmittance(2.0 * weight * aboveMeanUm / UM_PER_MM);
}

// The fundus's radiance: a measured reflectance, Lambertian, lit with no lobe of its own (the
// photo's material holds no gloss), facing `normal`; with the camera inside, by its lamp too.
fn retinaRadiance(point: vec3<f32>, normal: vec3<f32>, reflectance: vec3<f32>) -> vec3<f32> {
  return reflectance / PI * (diffuseIrradiance(point, normal, vec3<f32>(0.0)) + headlampIrradiance(point, normal));
}
