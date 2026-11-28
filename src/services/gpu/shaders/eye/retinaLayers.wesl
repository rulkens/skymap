// eye/retinaLayers.wesl — the OCT patch's varyings, band colours and scan volume (`retinaLayers`
// sub-layer, `buildRetinaLayersMesh`, `createRetinaLayersDraw`): each face carries the band on
// either side of it, so one two-sided draw shows the solid's outside and, through a cut, the band
// the cut plane passes through; the scan says how milky each point of its band is.

// Band colours where the scan is brightest, linear, from `EYE_RETINA_OCT_BANDS`.
override BAND_0_R: f32 = 0.5;
override BAND_0_G: f32 = 0.5;
override BAND_0_B: f32 = 0.5;
override BAND_1_R: f32 = 0.5;
override BAND_1_G: f32 = 0.5;
override BAND_1_B: f32 = 0.5;
override BAND_2_R: f32 = 0.5;
override BAND_2_G: f32 = 0.5;
override BAND_2_B: f32 = 0.5;
override BAND_3_R: f32 = 0.5;
override BAND_3_G: f32 = 0.5;
override BAND_3_B: f32 = 0.5;
override BAND_4_R: f32 = 0.5;
override BAND_4_G: f32 = 0.5;
override BAND_4_B: f32 = 0.5;
override BAND_5_R: f32 = 0.5;
override BAND_5_G: f32 = 0.5;
override BAND_5_B: f32 = 0.5;

// The band code for outside the stack (the vitreous above, the sclera below): the band count.
const OUTSIDE_BAND: u32 = 6u;
// The bands the macular pigment lies in: the inner retina down to the Henle fibres.
const MACULAR_BANDS: u32 = 3u;

// Where the scan sits (`createRetinaLayersDraw`): the pit in volume texels, the lateral and axial
// pitch in mm, the flat row BM lies on, the codes of the vitreous and of the brightest tissue, BM's
// depth under the smooth wall, and the wall's osculating sphere at the back pole.
override SCAN_PIT_X: f32 = 0.0;
override SCAN_PIT_Y: f32 = 0.0;
override SCAN_PX_MM: f32 = 0.0;
override SCAN_ROW_MM: f32 = 0.0;
override SCAN_BM_ROW: f32 = 0.0;
override SCAN_VITREOUS_CODE: f32 = 0.0;
override SCAN_TOP_CODE: f32 = 0.0;
override BM_BELOW_WALL_MM: f32 = 0.0;
override WALL_RADIUS_MM: f32 = 0.0;
override WALL_CENTRE_Z_MM: f32 = 0.0;

// r8 (or BC4/ASTC) log backscatter, BM flattened onto row SCAN_BM_ROW; a 1-texel stand-in until
// the volume lands.
@group(1) @binding(0) var scanVolume: texture_3d<f32>;
@group(1) @binding(1) var scanSampler: sampler;

// The code is log backscatter, read from the vitreous's code (clear) to the brightest tissue's and
// raised to SCATTER_POWER, which reopens part of the log scale's squeezed contrast so only the
// strongest scatterers turn milky [M]; brightness never drops below TRANSLUCENT_FLOOR, the light a
// clear nuclear layer still returns [M]. FLAT_SCATTER stands in until the volume lands.
const SCATTER_POWER: f32 = 2.0;
const TRANSLUCENT_FLOOR: f32 = 0.15;
const FLAT_SCATTER: f32 = 0.5;
// Macular pigment: peak optical density 0.5 at 460 nm [S] (Bone et al. 1988), a Gaussian of 1/e
// radius 0.5 mm round the pit, about 1.4 deg half width [M, after Hammond et al. 1997]; absorbance
// per channel relative to the peak, lutein and zeaxanthin taking blue only [S, rounded].
const MACULAR_PEAK_DENSITY: f32 = 0.5;
const MACULAR_RADIUS_MM: f32 = 0.5;
const MACULAR_ABSORBANCE = vec3<f32>(0.0, 0.1, 0.9);
// A section shows the pigment inside one band, a share of its column [M].
const SECTION_MACULAR_PASSES: f32 = 0.5;

struct RetinaLayersVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
  // The band in front of the face's normal, the band behind it, 1 on a side wall else 0.
  @location(2) @interpolate(flat) bands: vec3<u32>,
};

fn bandAlbedo(band: u32) -> vec3<f32> {
  var albedos = array<vec3<f32>, 6>(
    vec3<f32>(BAND_0_R, BAND_0_G, BAND_0_B),
    vec3<f32>(BAND_1_R, BAND_1_G, BAND_1_B),
    vec3<f32>(BAND_2_R, BAND_2_G, BAND_2_B),
    vec3<f32>(BAND_3_R, BAND_3_G, BAND_3_B),
    vec3<f32>(BAND_4_R, BAND_4_G, BAND_4_B),
    vec3<f32>(BAND_5_R, BAND_5_G, BAND_5_B),
  );
  return albedos[min(band, OUTSIDE_BAND - 1u)];
}

// A point in eye mm to scan texels (x, y px from the volume's corner, z rows from its top): the
// mesh's placement inverted (geodesic polar coordinates round the pit, height along the wall's
// normal) on the wall's osculating sphere, which keeps within 0.3 um of the ellipsoid here.
fn scanTexel(pointMm: vec3<f32>) -> vec3<f32> {
  let fromCentre = pointMm - vec3<f32>(0.0, 0.0, WALL_CENTRE_Z_MM);
  let offAxis = length(fromCentre.xy);
  let arcMm = WALL_RADIUS_MM * atan2(offAxis, -fromCentre.z);
  // East (nasal, eye +x) and north (low B-scan, eye +y) along the wall.
  let lateralMm = fromCentre.xy * (arcMm / max(offAxis, 1e-6));
  let aboveBmMm = WALL_RADIUS_MM - length(fromCentre) + BM_BELOW_WALL_MM;
  return vec3<f32>(
    SCAN_PIT_X + lateralMm.x / SCAN_PX_MM,
    SCAN_PIT_Y - lateralMm.y / SCAN_PX_MM,
    SCAN_BM_ROW - aboveBmMm / SCAN_ROW_MM,
  );
}

// The mip whose axial row (the finest pitch, across the bands) matches the pixel's footprint.
fn scanLod(footprintMm: f32) -> f32 {
  return log2(max(footprintMm / SCAN_ROW_MM, 1.0));
}

// How milky the tissue is at `texel`, 0 to 1: one trilinear read.
fn scanScatter(texel: vec3<f32>, lod: f32) -> f32 {
  let size = vec3<f32>(textureDimensions(scanVolume));
  if (size.z <= 1.0) {
    return FLAT_SCATTER;
  }
  let code = textureSampleLevel(scanVolume, scanSampler, (texel + 0.5) / size, lod).r * 255.0;
  let share = clamp((code - SCAN_VITREOUS_CODE) / (SCAN_TOP_CODE - SCAN_VITREOUS_CODE), 0.0, 1.0);
  return pow(share, SCATTER_POWER);
}

// What the macular pigment lets through at `texel` over `passes` crossings of its layer.
fn macularTransmittance(texel: vec3<f32>, passes: f32) -> vec3<f32> {
  let eccentricity = length(texel.xy - vec2<f32>(SCAN_PIT_X, SCAN_PIT_Y)) * SCAN_PX_MM / MACULAR_RADIUS_MM;
  let density = MACULAR_PEAK_DENSITY * exp(-eccentricity * eccentricity) * passes;
  return pow(vec3<f32>(10.0), -density * MACULAR_ABSORBANCE);
}

// A band's tissue at `texel`, as a section or a side wall shows it: its colour times how much
// light the scan says it scatters back.
fn bandAlbedoAt(band: u32, texel: vec3<f32>, lod: f32) -> vec3<f32> {
  let albedo = bandAlbedo(band) * mix(TRANSLUCENT_FLOOR, 1.0, scanScatter(texel, lod));
  return select(albedo, albedo * macularTransmittance(texel, SECTION_MACULAR_PASSES), band < MACULAR_BANDS);
}
