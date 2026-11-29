// eye/retina.wesl — the retina's two maps, where a point falls on them and how the fundus shades
// (`fundusRadiance`), shared by the retina's own surface (retinaFragment.wesl), the clear tissues'
// refracted view of it (refraction.wesl) and the OCT patch's floor. The bake's projection:
// azimuthal equidistant about the ellipsoid centre from the back pole (-z); +x right and +y up seen
// from inside, v = 0 the top row.
// Round the fovea a third map, the capillary net's centrelines (`foveaCapillaries`), draws it sharp
// up close.

import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::light::diffuseIrradiance;
import package::eye::light::headlampIrradiance;
import package::eye::light::headlampIrradianceOn;
import package::eye::oraSerrata::ORA_ALBEDO;
import package::eye::sclera::scleraSampler;
import package::lib::analyticSphere::UvGradients;
import package::lib::math::PI;
import package::lib::math::fadeBand;

@group(0) @binding(7) var retinaMaterialMap: texture_2d<f32>;
@group(0) @binding(8) var retinaReliefMap: texture_2d<f32>;
// buildFoveaDetail.py's map: R the signed distance to the nearest superficial vessel's wall, B its
// radius, G the deep plexus's blood chord (softened by the tissue above), A the local mean chord, each
// over its FOVEA_* range. The draw's own group, a 1-texel stand-in (no vessels) until it lands.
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
// The relief map's slope scale, from eye/retina-material.json; a normal byte decodes as
// (byte - 128) / 127 · NORMAL_SCALE, here on unorm texels.
override NORMAL_SCALE: f32 = 0.0;
const NORMAL_ZERO: f32 = 128.0 / 255.0;
const NORMAL_UNIT: f32 = 127.0 / 255.0;
// Closer to the pole than this (radians), the map's squeeze has no limit to take.
const POLE_GUARD_RAD: f32 = 1e-4;
// The fovea map: a square this wide on the pit and its channels' ranges; each plexus this far under
// the ILM, deepening over this span off the pit [M]; tissue scattering a sheet over this share of
// its path past the superficial's head-on one [S] (buildFoveaDetail.py, which blurs the deep sheet
// head-on; eyeFoveaDetail.parity.test.ts). Seen from the vitreous (1.336) through retina (1.36).
const FOVEA_DETAIL_SPAN_MM: f32 = 2.8;
const FOVEA_WALL_RANGE_UM = vec2<f32>(-20.0, 24.0);
const FOVEA_RADIUS_RANGE_UM: f32 = 20.0;
const FOVEA_DEEP_CHORD_RANGE_UM: f32 = 8.0;
const FOVEA_MEAN_CHORD_RANGE_UM: f32 = 8.0;
const SUPERFICIAL_DEPTH_UM = vec2<f32>(35.0, 85.0);
const DEEP_DEPTH_UM = vec2<f32>(70.0, 160.0);
const PLEXUS_DEPTH_RAMP_MM = vec2<f32>(0.1, 1.0);
const SCATTER_PER_UM: f32 = 0.06;
const VITREOUS_OVER_RETINA: f32 = 1.336 / 1.36;
// Past 60 deg in the tissue a ray's offset and path stop growing: a grazing view cannot run away.
const MIN_SLANT_COS: f32 = 0.5;
// A mip level L blurs by about 2^L half-texels (its box and the bilinear tent).
const MIP_SIGMA_TEXELS: f32 = 0.5;
// The net thins out over most of the scan's radius (1.4 mm at its nearest edge) [M]: the map round
// it has no capillaries at this scale, so a rim would draw a disc.
const FOVEA_EDGE_MM = vec2<f32>(0.45, 1.38);
// The net fades in as the footprint (|fwidth|, about 1.5 px) falls from 12 to 4 um, a capillary
// from under a pixel wide to about two, so far out it never shimmers; and as the camera comes
// within 8 to 3 mm (`EYE_CAPILLARY_NEAR_FADE_BAND_MM`, a FadeBand; parity test), where the scan's
// 2.8 mm fill most of the view, so its edge never reads as a patch on the wider fundus. Both ramps
// are wide: wheeling in shows no step.
const CAPILLARY_FADE_UM = vec2<f32>(4.0, 12.0);
const CAPILLARY_NEAR_MM = vec2<f32>(3.0, 8.0);
// A third of the footprint is about half a pixel: the tube widens by that, its blood kept.
const PIXEL_SPREAD_SHARE: f32 = 1.0 / 3.0;
// Off every vessel (radius 0) a tube with no spread would divide by zero.
const EMPTY_TUBE_UM2: f32 = 1e-6;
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

// The fundus's vessel-free albedo off its material texel (sRGB-decoded by the format).
fn fundusAlbedo(material: vec4<f32>) -> vec3<f32> {
  return material.rgb * vec3<f32>(ALBEDO_SCALE_R, ALBEDO_SCALE_G, ALBEDO_SCALE_B);
}

// What the fundus reflects from its two texels (relief r: s = 1 artery, 0 vein), giving way to the
// ora's own by `share` (oraSerrata.wesl `retinaShare`).
fn retinaReflectance(material: vec4<f32>, relief: vec4<f32>, share: f32) -> vec3<f32> {
  let absorbance = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), relief.r);
  return mix(ORA_ALBEDO, fundusAlbedo(material) * exp(-material.a * DEPTH_MAX * absorbance), share);
}

// What blood lets through over `columnMm` of it, per channel.
fn bloodTransmittance(columnMm: f32) -> vec3<f32> {
  let relative = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), CAPILLARY_OXYGENATION);
  return exp(-BLOOD_GREEN_PER_MM * relative * columnMm);
}

// The view ray refracted into the retina at `point` (Snell scales its tangential part): its
// sideways run per um of depth as a fovea map uv step, and the cosine of its slant in the tissue.
// The bowl's normal near the pole is the ellipsoid centre's direction; the map runs along x, y there.
struct TissueRay {
  uvPerUm: vec2<f32>,
  slant: f32,
};

fn tissueRay(point: vec3<f32>) -> TissueRay {
  let up = normalize(vec3<f32>(0.0, 0.0, CENTRE_Z_MM) - point);
  let view = normalize(point - eye.cameraPosMm);
  let down = -dot(view, up);
  let across = (view + up * down) * VITREOUS_OVER_RETINA;
  let slant = sqrt(max(1.0 - dot(across, across), MIN_SLANT_COS * MIN_SLANT_COS));
  let runPerUm = across.xy * sign(down) / (slant * UM_PER_MM * FOVEA_DETAIL_SPAN_MM);
  return TissueRay(runPerUm * vec2<f32>(1.0, -1.0), slant);
}

// What the fovea's vessels let through at `point` (`chart` its place), crossed on the way in and
// out. Each plexus is read where the refracted view meets its depth, so the sheets slide against
// each other and the surface as the camera moves. A superficial vessel is a tube round its wall
// distance: a slanted ray crosses one lying across the view wider, one along it over a longer
// path; with no direction to hand, each takes half of both (the root of the slant), so its blood
// grows by the slant as the deep sheet's and the mean's do. Tissue above blurs a sheet by its path past the superficial's head-on
// one (a tube widened, its blood kept; the deep sheet a coarser mip), so a grazing view softens.
// Within a pixel a tube widens the same way, so it thins out rather than shimmers. The local mean
// capillary chord comes off, as the photo holds it: the net keeps the map's tone, its fade shows
// no step. Exactly 1, and no read, where it is out of reach (a far view is unchanged); else two.
fn foveaCapillaries(point: vec3<f32>, chart: RetinaChart, footprintMm: f32) -> vec3<f32> {
  let footprintUm = footprintMm * UM_PER_MM;
  let offPitMm = chart.psi * length(point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM));
  let weight = (1.0 - smoothstep(CAPILLARY_FADE_UM.x, CAPILLARY_FADE_UM.y, footprintUm))
    * fadeBand(CAPILLARY_NEAR_MM, length(point - eye.cameraPosMm))
    * (1.0 - smoothstep(FOVEA_EDGE_MM.x, FOVEA_EDGE_MM.y, offPitMm));
  if (weight <= 0.0) {
    return vec3<f32>(1.0);
  }
  let uv = vec2<f32>(0.5) + offPitMm / FOVEA_DETAIL_SPAN_MM * vec2<f32>(chart.around.x, -chart.around.y);
  let texelUm = FOVEA_DETAIL_SPAN_MM * UM_PER_MM / f32(textureDimensions(foveaDetailMap).x);
  let lod = log2(max(footprintUm / (2.0 * texelUm), 1.0));
  let ray = tissueRay(point);
  let ramp = smoothstep(PLEXUS_DEPTH_RAMP_MM.x, PLEXUS_DEPTH_RAMP_MM.y, offPitMm);
  let depthUm = mix(vec2<f32>(SUPERFICIAL_DEPTH_UM.x, DEEP_DEPTH_UM.x), vec2<f32>(SUPERFICIAL_DEPTH_UM.y, DEEP_DEPTH_UM.y), ramp);
  let scatterUm = SCATTER_PER_UM * max(depthUm / ray.slant - depthUm.x, vec2<f32>(0.0));
  let bakedUm = SCATTER_PER_UM * (depthUm.y - depthUm.x);
  let deepAddedUm = sqrt(max(scatterUm.y * scatterUm.y - bakedUm * bakedUm, 0.0));
  let deepLod = max(lod, log2(max(deepAddedUm / (MIP_SIGMA_TEXELS * texelUm), 1.0)));
  let vessels = textureSampleLevel(foveaDetailMap, scleraSampler, uv + ray.uvPerUm * depthUm.x, lod);
  let deep = textureSampleLevel(foveaDetailMap, scleraSampler, uv + ray.uvPerUm * depthUm.y, deepLod).g;
  let radiusUm = vessels.b * FOVEA_RADIUS_RANGE_UM;
  let distanceUm = max(mix(FOVEA_WALL_RANGE_UM.x, FOVEA_WALL_RANGE_UM.y, vessels.r) + radiusUm, 0.0);
  let spreadUm = PIXEL_SPREAD_SHARE * footprintUm;
  let tubeSq = max(radiusUm * radiusUm + spreadUm * spreadUm + scatterUm.x * scatterUm.x, EMPTY_TUBE_UM2);
  let halfSlant = sqrt(ray.slant);
  let acrossUm = distanceUm * halfSlant;
  let chordUm = 2.0 * sqrt(max(tubeSq - acrossUm * acrossUm, 0.0)) * radiusUm * radiusUm / (tubeSq * halfSlant);
  let aboveMeanUm = chordUm + (deep * FOVEA_DEEP_CHORD_RANGE_UM - vessels.a * FOVEA_MEAN_CHORD_RANGE_UM) / ray.slant;
  return bloodTransmittance(2.0 * weight * aboveMeanUm / UM_PER_MM);
}

// The fundus's radiance: a measured reflectance, Lambertian, lit with no lobe of its own (the
// photo's material holds no gloss), facing `normal`; with the camera inside, by its lamp too.
fn retinaRadiance(point: vec3<f32>, normal: vec3<f32>, reflectance: vec3<f32>) -> vec3<f32> {
  return reflectance / PI * (diffuseIrradiance(point, normal) + headlampIrradiance(point, normal));
}

// The fundus at `point` (`chart` its place) seen along `dir`: its two map reads over `gradients`,
// the ora's `share`, the capillary net's transmittance, and the relief laid on the smooth surface's
// unit normal `surface` (either side). The retina mesh and the clear tissues' trace of it both shade
// here, so the two agree wherever they meet the same point from the same way in.
fn fundusRadiance(
  point: vec3<f32>, chart: RetinaChart, surface: vec3<f32>, dir: vec3<f32>, gradients: UvGradients,
  share: f32, capillaries: vec3<f32>,
) -> vec3<f32> {
  let material = textureSampleGrad(retinaMaterialMap, scleraSampler, chart.uv, gradients.ddx, gradients.ddy);
  let relief = textureSampleGrad(retinaReliefMap, scleraSampler, chart.uv, gradients.ddx, gradients.ddy);
  let reflectance = retinaReflectance(material, relief, share) * capillaries;

  // The relief's frame: N into the vitreous, t along increasing u, b = N x t. On the azimuthal map
  // dP/du runs along cos(phi) e_psi - sin(phi) (sin(psi) / psi) e_phi; laid into the surface's own
  // tangent plane, the direction is right to under half a degree on this ellipsoid.
  let psi = chart.psi;
  let around = chart.around;
  let inward = select(surface, -surface, dot(surface, point - vec3<f32>(0.0, 0.0, CENTRE_Z_MM)) > 0.0);
  let alongPsi = vec3<f32>(cos(psi) * around, sin(psi));
  let alongPhi = vec3<f32>(-around.y, around.x, 0.0);
  let squeeze = select(sin(psi) / psi, 1.0, psi < POLE_GUARD_RAD);
  let alongU = around.x * alongPsi - around.y * squeeze * alongPhi;
  let tangent = normalize(alongU - inward * dot(alongU, inward));
  let bitangent = cross(inward, tangent);
  let slope = (relief.gb - NORMAL_ZERO) / NORMAL_UNIT * NORMAL_SCALE * share;
  let lift = sqrt(max(1.0 - dot(slope, slope), 0.0));
  let shading = normalize(slope.x * tangent + slope.y * bitangent + lift * inward);
  // Seen from outside the bowl, the back face takes the mirrored normal.
  let facing = cutBevel(point, select(shading, -shading, dot(inward, dir) > 0.0));
  return retinaRadiance(point, facing, reflectance);
}

// The fundus with the neural retina lifted off (the floor the tissue window bares): the photo's
// colour is the pigment epithelium and the choroid's blood seen through an all but clear retina,
// so the floor is the map's vessel-free albedo at `chart`, lit at `point` on its `normal` as the
// fundus is, the inside light held on the floor's own sphere (`floorCentre`, `floorRadiusMm`):
// held on the fundus's, it fell off as the square of the retina's depth over the camera's height
// and went out once the camera dipped into the retina. The vessels and the capillary net lie in
// the retina the window took. One map read.
fn fundusFloorRadiance(point: vec3<f32>, chart: RetinaChart, normal: vec3<f32>, gradients: UvGradients, floorCentre: vec3<f32>, floorRadiusMm: f32) -> vec3<f32> {
  let material = textureSampleGrad(retinaMaterialMap, scleraSampler, chart.uv, gradients.ddx, gradients.ddy);
  let irradiance = diffuseIrradiance(point, normal) + headlampIrradianceOn(point, normal, floorCentre, floorRadiusMm);
  return fundusAlbedo(material) / PI * irradiance;
}
