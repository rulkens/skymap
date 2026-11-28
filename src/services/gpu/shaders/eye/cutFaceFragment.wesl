// eye/cutFaceFragment.wesl — the solid tissue a cut exposes, read from the tissue map: the eye's
// meridian section over (r from the optical axis, z), so a point on the plane maps to
// (length(p.xy), p.z) (buildTissueMap.py; the eye as a solid of revolution). Each tissue's matte look
// (`EYE_TISSUES`) carries its structure and the cut's relief (tissueStructure.wesl), lit as wet tissue
// (tissue.wesl); fluids are discarded so the hollow eye shows through. Two reads: one nearest texel
// for the ids and its raw distance, one filtered for the depth through the tissue and, within a texel
// of a border, the distance whose zero places the border between texels (tissueMapProofs.py
// `sample`). With a rounded cut edge the rim leans (clip.wesl).

import package::eye::clip::bevelToward;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::tissue::Tissue;
import package::eye::tissue::tissueRadiance;
import package::eye::tissue::tissueRelief;
import package::eye::tissueStructure::NOMINAL_THICKNESS_MM;
import package::eye::tissueStructure::TISSUE_SURFACE;
import package::eye::tissueStructure::TissueCoords;
import package::eye::tissueStructure::tissueSection;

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
// The polar angle's centres (tissue-map.json `centres_z_mm`) and the arc radius that turns it into mm
// along the wall: one radius per centre, so lines of equal arc run straight out from the centre.
const GLOBE_CENTRE_Z_MM: f32 = -12.96;
const LENS_CENTRE_Z_MM: f32 = -5.865;
const GLOBE_ARC_RADIUS_MM: f32 = 11.5;
const LENS_ARC_RADIUS_MM: f32 = 4.0;
const LENS_CORTEX: u32 = 7u;
const LENS_NUCLEUS: u32 = 8u;
// Per tissue id, bit n set: tissue n lies on its outer face (depth 0), or touches it sideways
// (buildTissueMap.py DEPTH_FACES, parity test). A face toward any other id is its inner one.
const OUTER_NEIGHBOURS = array<u32, 13>(0x0u, 0x1u, 0x1u, 0x4u, 0x8u, 0x4u, 0x202u, 0x1e40u, 0x80u, 0x0u, 0x0u, 0x400u, 0x0u);
const SIDE_NEIGHBOURS = array<u32, 13>(0x0u, 0x4u, 0x2u, 0x20u, 0x20u, 0x5au, 0x20u, 0x0u, 0x0u, 0x0u, 0x0u, 0xa0u, 0x0u);
// The relief eases to the plane over this much of a border, so neither side's height steps there.
const RELIEF_BORDER_MM: f32 = 0.02;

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
  let pixelMm = max(length(fwidth(in.positionMm)), 1e-6);
  let axisMm = length(in.positionMm.xy);
  let texel = vec2<f32>(axisMm, MAP_Z_TOP_MM - in.positionMm.z) / MAP_TEXEL_MM;
  if (texel.y < 0.0 || any(texel >= MAP_SIZE)) {
    discard;
  }
  let nearest = textureLoad(tissueMap, vec2<i32>(texel), 0);
  // Every pixel takes the filtered read now (it was only near borders): the depth is in it.
  let filtered = textureSampleLevel(tissueMap, tissueSampler, texel / MAP_SIZE, 0.0);
  let code = u32(round(nearest.r * 255.0));
  let own = code >> 4u;
  let other = code & 15u;
  let lower = min(own, other);
  let upper = max(own, other);
  // Signed distance into the lower id: filtered near a border, else a plain side.
  var inLower = select(-FAR_MM, FAR_MM, own == lower);
  if (abs(signedDistanceMm(nearest.g)) < NEAR_BORDER_MM) {
    inLower = signedDistanceMm(filtered.g);
  }
  let lowerCover = clamp(0.5 + inLower / pixelMm, 0.0, 1.0);
  let lowerLook = tissues.looks[min(lower, TISSUE_COUNT - 1u)];
  let upperLook = tissues.looks[min(upper, TISSUE_COUNT - 1u)];
  // Opaque: a fluid or hidden side is the hollow behind, so the border is the half-cover line
  // there; between two shown tissues the colours blend over one pixel.
  let showLower = lowerLook.w > 0.5;
  let showUpper = upperLook.w > 0.5;
  let lowerWins = lowerCover >= 0.5;
  let shaded = select(upper, lower, lowerWins);

  // Depth: the filtered B, except within a texel of a border, where it blends in the neighbour's
  // (a 1 against a 0) and the exact distance to that face takes over; not at a sideways border.
  let intoShaded = abs(inLower);
  let neighbourBit = 1u << select(lower, upper, lowerWins);
  let shadedRow = min(shaded, TISSUE_COUNT - 1u);
  let outerFace = (OUTER_NEIGHBOURS[shadedRow] & neighbourBit) != 0u;
  let sideways = (SIDE_NEIGHBOURS[shadedRow] & neighbourBit) != 0u;
  let faceDepth = intoShaded / NOMINAL_THICKNESS_MM[shadedRow];
  let nearFace = select(smoothstep(MAP_TEXEL_MM, 0.5 * MAP_TEXEL_MM, intoShaded), 0.0, sideways);
  let depth = mix(filtered.b, select(1.0 - faceDepth, faceDepth, outerFace), nearFace);
  let inLens = shaded == LENS_CORTEX || shaded == LENS_NUCLEUS;
  let centreZ = select(GLOBE_CENTRE_Z_MM, LENS_CENTRE_Z_MM, inLens);
  let polarRad = atan2(axisMm, in.positionMm.z - centreZ);
  let alongMm = polarRad * select(GLOBE_ARC_RADIUS_MM, LENS_ARC_RADIUS_MM, inLens);
  let radial = normalize(in.positionMm - vec3<f32>(0.0, 0.0, centreZ));
  let coords = TissueCoords(depth, fwidth(depth), alongMm, axisMm, polarRad, in.positionMm, radial, pixelMm);

  if ((lowerWins && !showLower) || (!lowerWins && !showUpper)) {
    discard;
  }
  // The losing side of a border between two shown tissues keeps its flat look over its share.
  let section = tissueSection(shaded, select(upperLook.rgb, lowerLook.rgb, lowerWins), coords);
  var albedo = section.albedo;
  if (showLower && showUpper) {
    albedo = mix(select(section.albedo, upperLook.rgb, lowerWins), select(lowerLook.rgb, section.albedo, lowerWins), lowerCover);
  }
  let towardCamera = dot(in.normal, eye.cameraPosMm - in.positionMm) > 0.0;
  var normal = select(-in.normal, in.normal, towardCamera);
  // Rounded edge: against a hidden side the rim leans toward the wall's own normal, taken as the
  // radial from the tissue's centre (out at its outer face, in at its inner one). The filtered
  // distance holds where it agrees with the nearest texel's to within a texel; elsewhere it is a
  // false zero where two nearest pairs meet, and the nearest texel's stands in.
  let nearestInto = abs(signedDistanceMm(nearest.g));
  let filteredInto = abs(signedDistanceMm(filtered.g));
  let rimMm = select(nearestInto, filteredInto, abs(filteredInto - nearestInto) < MAP_TEXEL_MM);
  if (select(!showLower, !showUpper, lowerWins)) {
    normal = bevelToward(normal, select(-radial, radial, outerFace), rimMm);
  }
  // The relief's normal from its height's screen derivatives: no pattern is evaluated twice.
  let relief = tissueRelief(in.positionMm, normal, section.reliefMm * smoothstep(0.0, RELIEF_BORDER_MM, intoShaded));
  let surface = TISSUE_SURFACE[shadedRow];
  // The lobe stretches along the wall: in the plane, across the radial.
  let along = cross(normal, radial);
  let fibre = select(normal, normalize(along), dot(along, along) > 1e-6);
  let tissue = Tissue(albedo, surface.x, surface.y, surface.z, surface.w, fibre);
  let view = normalize(in.positionMm - eye.cameraPosMm);
  return vec4<f32>(tissueRadiance(in.positionMm, normal, relief, view, tissue, length(fwidth(relief))), 1.0);
}
