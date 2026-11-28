// eye/cutFaceFragment.wesl — the solid tissue a cut exposes, read from the tissue map: the eye's
// meridian section over (r from the optical axis, z), so a point on the plane maps to
// (length(p.xy), p.z) (buildTissueMap.py; the eye as a solid of revolution). Flat matte colour per
// tissue (`EYE_TISSUES`), discarded over fluids so the hollow eye shows through. Two reads: one
// nearest texel for the ids and its raw distance, and, within a texel of a border, one filtered
// distance whose zero places the border between texels (tissueMapProofs.py `sample`).

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::lib::math::PI;

// Map layout and encoding (buildTissueMap.py, parity test): texel (col, row) centres at
// r = (col + 0.5) T, z = Z_TOP - (row + 0.5) T; G is (byte - 128) / 127 of the distance range.
const MAP_TEXEL_MM: f32 = 0.025;
const MAP_Z_TOP_MM: f32 = 0.3;
const MAP_SIZE = vec2<f32>(512.0, 1024.0);
const MAP_SDF_RANGE_MM: f32 = 0.25;
const TISSUE_COUNT: u32 = 13u;
// A texel this far (mm) from a border keeps its own id: where two nearest pairs meet mid-tissue the
// filtered distance passes a false zero.
const NEAR_BORDER_MM: f32 = MAP_TEXEL_MM;
// Stands in for "far from any border" in the coverage ramp below.
const FAR_MM: f32 = 1.0;

// Per tissue id: linear albedo, and w = 1 while its face shows (`createCutFaceDraw`).
struct CutFaceTissues {
  looks: array<vec4<f32>, TISSUE_COUNT>,
};

@group(1) @binding(0) var tissueMap: texture_2d<f32>;
@group(1) @binding(1) var tissueSampler: sampler;
@group(1) @binding(2) var<uniform> tissues: CutFaceTissues;

fn signedDistanceMm(encoded: f32) -> f32 {
  return (encoded * 255.0 - 128.0) / 127.0 * MAP_SDF_RANGE_MM;
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  // Before any discard: derivatives need uniform control flow.
  let pixelMm = max(length(fwidth(in.positionMm)), 1e-6);
  let texel = vec2<f32>(length(in.positionMm.xy), MAP_Z_TOP_MM - in.positionMm.z) / MAP_TEXEL_MM;
  if (texel.y < 0.0 || any(texel >= MAP_SIZE)) {
    discard;
  }
  let nearest = textureLoad(tissueMap, vec2<i32>(texel), 0);
  let code = u32(round(nearest.r * 255.0));
  let own = code >> 4u;
  let other = code & 15u;
  let lower = min(own, other);
  let upper = max(own, other);
  // Signed distance into the lower id: filtered near a border, else a plain side.
  var inLower = select(-FAR_MM, FAR_MM, own == lower);
  if (abs(signedDistanceMm(nearest.g)) < NEAR_BORDER_MM) {
    inLower = signedDistanceMm(textureSampleLevel(tissueMap, tissueSampler, texel / MAP_SIZE, 0.0).g);
  }
  let lowerCover = clamp(0.5 + inLower / pixelMm, 0.0, 1.0);
  let lowerLook = tissues.looks[min(lower, TISSUE_COUNT - 1u)];
  let upperLook = tissues.looks[min(upper, TISSUE_COUNT - 1u)];
  // Opaque: a fluid or hidden side is the hollow behind, so the border is the half-cover line
  // there; between two shown tissues the colours blend over one pixel.
  let showLower = lowerLook.w > 0.5;
  let showUpper = upperLook.w > 0.5;
  let lowerWins = lowerCover >= 0.5;
  if ((lowerWins && !showLower) || (!lowerWins && !showUpper)) {
    discard;
  }
  var albedo = select(upperLook.rgb, lowerLook.rgb, lowerWins);
  if (showLower && showUpper) {
    albedo = mix(upperLook.rgb, lowerLook.rgb, lowerCover);
  }
  let towardCamera = dot(in.normal, eye.cameraPosMm - in.positionMm) > 0.0;
  let normal = select(-in.normal, in.normal, towardCamera);
  return vec4<f32>(albedo / PI * diffuseIrradiance(in.positionMm, normal, vec3<f32>(0.0)), 1.0);
}
