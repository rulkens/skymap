// eye/retinaLayers.wesl — the OCT patch's varyings, band colours and scan volume (`retinaLayers`
// sub-layer, `buildRetinaLayersMesh`, `createRetinaLayersDraw`): each face carries the band on
// either side of it, so one two-sided draw shows the solid's outside and, through a cut, the band
// the cut plane passes through; the scan says how milky each point of its band is.

import package::eye::retina::DEOXY_B;
import package::eye::retina::DEOXY_G;
import package::eye::retina::DEOXY_R;
import package::eye::retina::OXY_B;
import package::eye::retina::OXY_G;
import package::eye::retina::OXY_R;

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
// pitch in mm, the flat row BM lies on, BM's depth under the smooth wall, and the wall's osculating
// sphere at the back pole.
override SCAN_PIT_X: f32 = 0.0;
override SCAN_PIT_Y: f32 = 0.0;
override SCAN_PX_MM: f32 = 0.0;
override SCAN_ROW_MM: f32 = 0.0;
override SCAN_BM_ROW: f32 = 0.0;
override BM_BELOW_WALL_MM: f32 = 0.0;
override WALL_RADIUS_MM: f32 = 0.0;
override WALL_CENTRE_Z_MM: f32 = 0.0;

// r8 (or BC4/ASTC) log backscatter, BM flattened onto row SCAN_BM_ROW; a 1-texel stand-in until
// the volume lands.
@group(1) @binding(0) var scanVolume: texture_3d<f32>;
@group(1) @binding(1) var scanSampler: sampler;
// The capillary plexuses' OCTA flow share on the volume's x y grid: R the superficial plexus, which
// lies in band 0, G the deep, in band 1 (the bake checks the slabs); a zero stand-in until it lands.
@group(1) @binding(2) var flowMap: texture_2d<f32>;

// OCTA saturates, so a capillary's share overstates its blood: the blood column through a slab is
// the share to FLOW_GAMMA times the column at share 1, the widest superficial vessel here (~100 um)
// and a dense deep capillary tangle (~15 um) [M]; over this scan's median slab depths, 38 and 19
// rows [S], a section's lumen share. Blood absorbs 25 /mm in green [S, oxy-Hb at 540-560 nm in
// 150 g/L blood, Prahl, rounded], red and blue in the retina map's ratios, half oxygenated [M].
const FLOW_GAMMA: f32 = 2.2;
const FULL_COLUMN_MM = vec2<f32>(0.1, 0.015);
const SLAB_DEPTH_MM = vec2<f32>(0.119, 0.06);
const BLOOD_GREEN_PER_MM: f32 = 25.0;
const CAPILLARY_OXYGENATION: f32 = 0.5;

// The code is log backscatter; FLAT_SCATTER stands in for its readings until the volume lands.
const FLAT_SCATTER: f32 = 0.5;
// In a section it is reflectance over this scan's band levels [S] (parafoveal mean A-scan): the
// outer nuclear layer, 98-106, is the clearest tissue, the ellipsoid and interdigitation zones,
// 180-190, the milkiest; the gamma keeps the nuclear layers clear and spreads the plexiform ones
// [M]. Choroid: blood-filled lumens about 100, stroma up to the choriocapillaris rim's 150 [S].
const CLEAREST_CODE: f32 = 98.0;
const MILKIEST_CODE: f32 = 205.0;
const REFLECTANCE_GAMMA: f32 = 1.25;
const LUMEN_CODE: f32 = 100.0;
const STROMA_CODE: f32 = 150.0;
// Local contrast: the code pushed off its mean LOCAL_LOD_STEP mips coarser (about 3 texels), which
// lifts the one-row ELM and the photoreceptor dips the build's denoise softened [M].
const LOCAL_CONTRAST: f32 = 1.0;
const LOCAL_LOD_STEP: f32 = 1.5;
// The dark ends, where `bandAlbedo` is the bright one: a clear neural band, near black on the dark
// behind it; the RPE's melanin, which its scatter barely changes; blood in a lumen [M].
const CLEAR_ALBEDO = vec3<f32>(0.06, 0.045, 0.05);
const RPE_SPREAD = vec2<f32>(0.7, 1.3);
const LUMEN_ALBEDO = vec3<f32>(0.16, 0.012, 0.01);
const RPE_BAND: u32 = 4u;
const CHOROID_BAND: u32 = 5u;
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

// The scan's 8-bit code at `texel`, one trilinear read; negative while the stand-in is bound.
fn scanCode(texel: vec3<f32>, lod: f32) -> f32 {
  let size = vec3<f32>(textureDimensions(scanVolume));
  if (size.z <= 1.0) {
    return -1.0;
  }
  return textureSampleLevel(scanVolume, scanSampler, (texel + 0.5) / size, lod).r * 255.0;
}

// The blood column (mm) through each plexus's slab at `texel`, superficial then deep: one read, its
// mip from the axial `lod` moved to the map's lateral pitch.
fn capillaryColumnMm(texel: vec3<f32>, lod: f32) -> vec2<f32> {
  let size = vec2<f32>(textureDimensions(flowMap));
  let lateralLod = max(lod - log2(SCAN_PX_MM / SCAN_ROW_MM), 0.0);
  let share = textureSampleLevel(flowMap, scanSampler, (texel.xy + 0.5) / size, lateralLod).rg;
  return pow(share, vec2<f32>(FLOW_GAMMA)) * FULL_COLUMN_MM;
}

// What blood lets through over `columnMm` of it, per channel.
fn bloodTransmittance(columnMm: f32) -> vec3<f32> {
  let relative = mix(vec3<f32>(DEOXY_R, DEOXY_G, DEOXY_B), vec3<f32>(OXY_R, OXY_G, OXY_B), CAPILLARY_OXYGENATION);
  return exp(-BLOOD_GREEN_PER_MM * relative * columnMm);
}

// What the macular pigment lets through at `texel` over `passes` crossings of its layer.
fn macularTransmittance(texel: vec3<f32>, passes: f32) -> vec3<f32> {
  let eccentricity = length(texel.xy - vec2<f32>(SCAN_PIT_X, SCAN_PIT_Y)) * SCAN_PX_MM / MACULAR_RADIUS_MM;
  let density = MACULAR_PEAK_DENSITY * exp(-eccentricity * eccentricity) * passes;
  return pow(vec3<f32>(10.0), -density * MACULAR_ABSORBANCE);
}

// A band's tissue at `texel`, as a section or a side wall shows it: the scan's code, sharpened
// against its local mean (two reads), carried from the band's dark end to its colour. In the two
// plexus bands a third read: the flow map has no depth, so its lumens fill the band's column at
// their blood share of it.
fn bandAlbedoAt(band: u32, texel: vec3<f32>, lod: f32) -> vec3<f32> {
  let code = scanCode(texel, lod);
  var reflectance = FLAT_SCATTER;
  var stroma = FLAT_SCATTER;
  if (code >= 0.0) {
    let sharp = code + LOCAL_CONTRAST * (code - scanCode(texel, lod + LOCAL_LOD_STEP));
    reflectance = pow(clamp((sharp - CLEAREST_CODE) / (MILKIEST_CODE - CLEAREST_CODE), 0.0, 1.0), REFLECTANCE_GAMMA);
    stroma = clamp((sharp - LUMEN_CODE) / (STROMA_CODE - LUMEN_CODE), 0.0, 1.0);
  }
  var albedo = mix(CLEAR_ALBEDO, bandAlbedo(band), reflectance);
  if (band == RPE_BAND) {
    albedo = bandAlbedo(band) * mix(RPE_SPREAD.x, RPE_SPREAD.y, reflectance);
  } else if (band == CHOROID_BAND) {
    albedo = mix(LUMEN_ALBEDO, bandAlbedo(band), stroma);
  } else if (band < 2u) {
    let lumen = clamp(capillaryColumnMm(texel, lod) / SLAB_DEPTH_MM, vec2<f32>(0.0), vec2<f32>(1.0));
    albedo = mix(albedo, LUMEN_ALBEDO, select(lumen.y, lumen.x, band == 0u));
  }
  return select(albedo, albedo * macularTransmittance(texel, SECTION_MACULAR_PASSES), band < MACULAR_BANDS);
}
