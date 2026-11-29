// eye/cutFaceFragment.wesl — the solid tissue a cut exposes, read from the tissue map: the eye's
// meridian section over (r from the optical axis, z), so a point on the plane maps to
// (length(p.xy), p.z) (buildTissueMap.py; the eye as a solid of revolution). Each tissue's matte look
// (`EYE_TISSUES`) carries its structure and the cut's relief (tissueStructure.wesl), lit as wet tissue
// (tissue.wesl); fluids are discarded so the hollow eye shows through. Two reads: one nearest texel
// for the ids and its raw distance, one filtered for the depth through the tissue and, within a texel
// of a border, the distance whose zero places the border between texels (tissueMapProofs.py
// `sample`). With a rounded cut edge the rim leans (clip.wesl).
// Two pipelines (`CLEAR_PASS`, `createCutFaceDraw`): the solid tissues among the opaque draws; lens
// and cornea last, blended, as the lens surface's glass: a sharp mirror over a faint scatter along
// the refracted ray's path, structure only modulating it, and past the body what that ray meets
// (refraction.wesl), else the plain blend. Over the limbus cornea and sclera grade into each other.

import package::eye::clip::bevelToward;
import package::eye::corneaShell::CORNEA;
import package::eye::corneaShell::CORNEA_CENTRE;
import package::eye::corneaShell::CORNEA_SCATTER_PER_MM;
import package::eye::corneaShell::GLOBE_ARC_RADIUS_MM;
import package::eye::corneaShell::GLOBE_CENTRE_Z_MM;
import package::eye::corneaShell::corneaExit;
import package::eye::corneaShell::corneaPathMm;
import package::eye::corneaShell::limbusGrade;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::lensBody::LENS_F0;
import package::eye::lensBody::LENS_ROUGHNESS;
import package::eye::lensBody::SCATTER_ALBEDO;
import package::eye::lensBody::ellipsoidSpan;
import package::eye::lensBody::faceOpacity;
import package::eye::lensBody::lensBackFace;
import package::eye::lensBody::lensTransmission;
import package::eye::optics::CORNEA_INDEX;
import package::eye::optics::LENS_INDEX;
import package::eye::optics::irisRestPoint;
import package::eye::refraction::SIGHT_NONE;
import package::eye::refraction::Sight;
import package::eye::refraction::refracting;
import package::eye::refraction::roomSight;
import package::eye::refraction::sightFootprint;
import package::eye::refraction::sightInAqueous;
import package::eye::refraction::sightRadiance;
import package::eye::refraction::sightThroughLens;
import package::eye::tissue::Tissue;
import package::eye::tissue::schlick;
import package::eye::tissue::tissueRadiance;
import package::eye::tissue::tissueRelief;
import package::eye::tissueStructure::NOMINAL_THICKNESS_MM;
import package::eye::tissueStructure::TISSUE_SURFACE;
import package::eye::tissueStructure::TissueCoords;
import package::eye::tissueStructure::tissueSection;
import package::eye::tissueWindow::tissueWindowCover;
import package::eye::tissueWindow::tissueWindowCoverStop;
import package::eye::tissueWindow::tissueWindowDistance;
import package::eye::tissueWindow::tissueWindowOpen;
import package::eye::tissueWindow::tissueWindowOpenStop;
import package::eye::tissueWindow::tissueWindowOpens;
import package::eye::tissueWindow::tissueWindowSampleMask;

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
// The lens's centre of polar angle and arc radius, as the globe's (corneaShell.wesl): one radius
// per centre, so lines of equal arc run straight out from the centre.
const LENS_CENTRE_Z_MM: f32 = -5.865;
const LENS_ARC_RADIUS_MM: f32 = 4.0;
const SCLERA: u32 = 2u;
const RETINA: u32 = 4u;
const IRIS: u32 = 6u;
const LENS_CORTEX: u32 = 7u;
const LENS_NUCLEUS: u32 = 8u;
// Set per pipeline: the clear tissues' pass, or the solid ones'; of those, where the see-through
// window opens them (tissueWindow.wesl), or the rest.
override CLEAR_PASS: bool = false;
override WINDOW_PASS: bool = false;
// CANDIDATE: the solid pass keeps the window's retina, its cover in alpha for `fsScreenDoor`.
override SCREEN_DOOR: bool = false;
override SAMPLE_COUNT: u32 = 4u;
// Cut gel and stroma are glass-smooth, as the lens surface (lensBody.wesl); their structure shows
// as scatter, amplified from the opaque look's tone, since a clear body shows it against what lies
// behind [M].
const STRUCTURE_SCATTER_GAIN: f32 = 3.0;
// The lens's ellipsoid for the section's path: the tissue map's lens texels [V], as the mesh's.
const LENS_CENTRE = vec3<f32>(0.0, 0.0, -6.1);
const LENS_RADII = vec3<f32>(4.5, 4.5, 1.85);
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

// How clear a tissue's section is: 1 lens, cornea to sclera across the limbus, else 0.
fn clarityOf(tissue: u32, limbus: f32) -> f32 {
  if (tissue == LENS_CORTEX || tissue == LENS_NUCLEUS) {
    return 1.0;
  }
  return select(0.0, 1.0 - limbus, tissue == CORNEA || tissue == SCLERA);
}

// A tissue's look, the cornea's turning to the sclera's over the limbus; w = 0 where it is hidden
// or drawn by the other pass.
fn lookOf(tissue: u32, limbus: f32) -> vec4<f32> {
  let row = min(tissue, TISSUE_COUNT - 1u);
  var look = tissues.looks[row];
  if (tissue == CORNEA) {
    look = vec4<f32>(mix(look.rgb, tissues.looks[SCLERA].rgb, limbus), look.w);
  }
  return select(vec4<f32>(look.rgb, 0.0), look, (clarityOf(tissue, limbus) > 0.0) == CLEAR_PASS);
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  return cutFaceShade(in);
}

struct ScreenDoorOut {
  @location(0) colour: vec4<f32>,
  @builtin(sample_mask) mask: u32,
};

@fragment
fn fsScreenDoor(in: EyeVertexOut) -> ScreenDoorOut {
  let shade = cutFaceShade(in);
  let mask = tissueWindowSampleMask(shade.a, in.clip.xy, 0u, SAMPLE_COUNT);
  if (mask == 0u) {
    discard;
  }
  return ScreenDoorOut(vec4<f32>(shade.rgb, 1.0), mask);
}

fn cutFaceShade(in: EyeVertexOut) -> vec4<f32> {
  // The see-through window's share of the retina is its own pass: outside it, that pass stops here.
  var windowMm = vec2<f32>(0.0);
  if (WINDOW_PASS) {
    windowMm = tissueWindowDistance(in.positionMm, tissueWindowCoverStop(false));
    if (!tissueWindowOpens(windowMm)) {
      discard;
    }
  }
  // The map holds the iris at the rest pupil: where the pupil has moved it, read where the mesh's
  // tissue sat (`irisRestPoint`) when the filtered read's four texels there hold iris, so its border
  // filters as at rest; iris the pupil has drawn off a point is aqueous now.
  let restPoint = irisRestPoint(in.positionMm);
  let restPixelMm = max(length(fwidth(restPoint)), 1e-6);
  let restUv = vec2<f32>(length(restPoint.xy), MAP_Z_TOP_MM - restPoint.z) / (MAP_TEXEL_MM * MAP_SIZE);
  let restIds = vec4<u32>(round(textureGather(0, tissueMap, tissueSampler, restUv) * 255.0)) >> vec4<u32>(4u);
  let atRest = any(restIds == vec4<u32>(IRIS)) || all(restPoint == in.positionMm);
  let mapMm = select(in.positionMm, restPoint, atRest);
  let pixelMm = select(max(length(fwidth(in.positionMm)), 1e-6), restPixelMm, atRest);
  let axisMm = length(mapMm.xy);
  let texel = vec2<f32>(axisMm, MAP_Z_TOP_MM - mapMm.z) / MAP_TEXEL_MM;
  if (texel.y < 0.0 || any(texel >= MAP_SIZE)) {
    discard;
  }
  let nearest = textureLoad(tissueMap, vec2<i32>(texel), 0);
  let code = u32(round(nearest.r * 255.0));
  let own = code >> 4u;
  let other = code & 15u;
  // The shaded id is one of the two: a pixel neither of whose ids this pass draws stops here, before
  // the second read and the structure (most of the square, in the clear pass).
  let limbus = limbusGrade(in.positionMm);
  if ((clarityOf(own, limbus) > 0.0) != CLEAR_PASS && (clarityOf(other, limbus) > 0.0) != CLEAR_PASS) {
    discard;
  }
  // Every pixel takes the filtered read now (it was only near borders): the depth is in it.
  let filtered = textureSampleLevel(tissueMap, tissueSampler, texel / MAP_SIZE, 0.0);
  let lower = min(own, other);
  let upper = max(own, other);
  // Signed distance into the lower id: filtered near a border, else a plain side.
  var inLower = select(-FAR_MM, FAR_MM, own == lower);
  if (abs(signedDistanceMm(nearest.g)) < NEAR_BORDER_MM) {
    inLower = signedDistanceMm(filtered.g);
  }
  let lowerCover = clamp(0.5 + inLower / pixelMm, 0.0, 1.0);
  let lowerLook = lookOf(lower, limbus);
  let upperLook = lookOf(upper, limbus);
  // A fluid, hidden or other-pass side is the hollow behind, so the border is the half-cover line
  // there; between two drawn tissues the colours blend over one pixel.
  let showLower = lowerLook.w > 0.5;
  let showUpper = upperLook.w > 0.5;
  let lowerWins = lowerCover >= 0.5;
  let shaded = select(upper, lower, lowerWins);
  // The window opens the retina's tissue only; the choroid and sclera under it stay, a floor. The
  // opaque pass asks it of the retina alone, and only whether it opens.
  var windowed = false;
  if (shaded == RETINA && SCREEN_DOOR) {
    windowMm = tissueWindowDistance(in.positionMm, tissueWindowCoverStop(false));
    windowed = tissueWindowOpens(windowMm);
  } else if (shaded == RETINA) {
    windowed = WINDOW_PASS || tissueWindowOpens(tissueWindowDistance(in.positionMm, tissueWindowOpenStop()));
  }
  if (!CLEAR_PASS && !SCREEN_DOOR && windowed != WINDOW_PASS) {
    discard;
  }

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
  let polarRad = atan2(axisMm, mapMm.z - centreZ);
  let alongMm = polarRad * select(GLOBE_ARC_RADIUS_MM, LENS_ARC_RADIUS_MM, inLens);
  let radial = normalize(mapMm - vec3<f32>(0.0, 0.0, centreZ));
  let coords = TissueCoords(depth, fwidth(depth), alongMm, axisMm, polarRad, mapMm, radial, pixelMm);

  if ((lowerWins && !showLower) || (!lowerWins && !showUpper) || (shaded == IRIS && !atRest)) {
    discard;
  }
  // The losing side of a border between two drawn tissues keeps its flat look over its share.
  let tone = tissueSection(shaded, vec3<f32>(1.0), coords);
  let shadedLook = select(upperLook.rgb, lowerLook.rgb, lowerWins);
  var albedo = shadedLook * tone.albedo;
  if (showLower && showUpper) {
    albedo = mix(select(albedo, upperLook.rgb, lowerWins), select(lowerLook.rgb, albedo, lowerWins), lowerCover);
  }
  let towardCamera = dot(in.normal, eye.cameraPosMm - in.positionMm) > 0.0;
  let planeNormal = select(-in.normal, in.normal, towardCamera);
  // Rounded edge: against a hidden side the rim leans toward the wall's own normal (out at its
  // outer face, in at its inner one): the lens's ellipsoid, the cornea's shell, else the radial
  // from the tissue's centre. The filtered distance holds where it agrees with the nearest texel's
  // to within a texel; elsewhere it is a false zero where two nearest pairs meet, and the nearest
  // texel's stands in.
  let nearestInto = abs(signedDistanceMm(nearest.g));
  let filteredInto = abs(signedDistanceMm(filtered.g));
  let rimMm = select(nearestInto, filteredInto, abs(filteredInto - nearestInto) < MAP_TEXEL_MM);
  let lensWall = normalize((in.positionMm - LENS_CENTRE) / (LENS_RADII * LENS_RADII));
  let wall = select(select(radial, normalize(in.positionMm - CORNEA_CENTRE), shaded == CORNEA), lensWall, inLens);
  var normal = planeNormal;
  if (tissues.looks[min(select(lower, upper, lowerWins), TISSUE_COUNT - 1u)].w < 0.5) {
    normal = bevelToward(normal, select(-wall, wall, outerFace), rimMm);
  }
  // The relief's normal from its height's screen derivatives: no pattern is evaluated twice.
  let relief = tissueRelief(in.positionMm, normal, tone.reliefMm * smoothstep(0.0, RELIEF_BORDER_MM, intoShaded));
  let spread = length(fwidth(relief));
  let smoothSpread = length(fwidth(normal));
  let surface = TISSUE_SURFACE[shadedRow];
  // The lobe stretches along the wall: in the plane, across the radial.
  let along = cross(normal, radial);
  let fibre = select(normal, normalize(along), dot(along, along) > 1e-6);
  let tissue = Tissue(albedo, surface.x, surface.y, surface.z, surface.w, fibre);
  let view = normalize(in.positionMm - eye.cameraPosMm);
  if (!CLEAR_PASS) {
    let radiance = tissueRadiance(in.positionMm, normal, relief, view, tissue, spread);
    if (WINDOW_PASS) {
      let cover = tissueWindowCover(tissueWindowOpen(windowMm));
      return vec4<f32>(radiance * cover, cover);
    }
    // One return, not one per windowed fragment: the clear pass's derivatives below need uniform flow.
    return vec4<f32>(radiance, select(1.0, tissueWindowCover(tissueWindowOpen(windowMm)), SCREEN_DOOR && windowed));
  }

  // Clear: the view ray bent into the body at the plane gives the path its scattering grows with.
  let clarity = clarityOf(shaded, limbus);
  var solid = vec3<f32>(0.0);
  if (clarity < 1.0) {
    solid = tissueRadiance(in.positionMm, normal, relief, view, tissue, spread);
  }
  let inward = refract(view, planeNormal, 1.0 / select(CORNEA_INDEX, LENS_INDEX, inLens));
  let structure = max(1.0 + STRUCTURE_SCATTER_GAIN * (tone.albedo.g - 1.0), 0.0);
  var cover = 1.0 - exp(-CORNEA_SCATTER_PER_MM * structure * corneaPathMm(in.positionMm, inward, depth, NOMINAL_THICKNESS_MM[shadedRow]));
  var scatterAlbedo = mix(tissues.looks[CORNEA].rgb, tissues.looks[SCLERA].rgb, limbus);
  var headOn = surface.y;
  if (inLens) {
    // The lens surface's own glass; its back face takes the other half of the path (lensFragment.wesl).
    cover = faceOpacity(structure * ellipsoidSpan(in.positionMm, inward, LENS_CENTRE, LENS_RADII).y);
    scatterAlbedo = SCATTER_ALBEDO;
    headOn = LENS_F0;
  }
  let reflectance = schlick(headOn, max(dot(-view, normal), 0.0));
  // The tissue lobe scales the albedo by (1 - reflectance), so the cover's share of it rides in it.
  let glass = Tissue(scatterAlbedo * cover, LENS_ROUGHNESS, headOn, 0.0, 0.0, normal);
  var clear = vec4<f32>(tissueRadiance(in.positionMm, normal, normal, view, glass, smoothSpread), cover * (1.0 - reflectance));

  // Past the body: out of the lens's far face (whose own mirror and scatter this draw covers), or
  // out of the cornea into the room or the aqueous.
  if (!refracting()) {
    return mix(vec4<f32>(solid, 1.0), clear, clarity);
  }
  var sight = Sight(SIGHT_NONE, in.positionMm, inward);
  var farFace = vec4<f32>(0.0);
  var transmission = vec3<f32>(1.0);
  if (inLens) {
    let through = sightThroughLens(in.positionMm, inward, LENS_CENTRE, LENS_RADII);
    sight = through.sight;
    farFace = lensBackFace(through.exit, inward, through.outward, through.spanMm);
    transmission = lensTransmission(through.spanMm);
  } else {
    let exit = corneaExit(in.positionMm, inward, depth, NOMINAL_THICKNESS_MM[shadedRow]);
    if (exit.leaves && exit.intoAir) {
      sight = roomSight(exit.point, exit.dir);
    } else if (exit.leaves) {
      sight = sightInAqueous(exit.point, exit.dir, LENS_CENTRE, LENS_RADII);
    }
  }
  let footprint = sightFootprint(sight);
  if (sight.kind != SIGHT_NONE) {
    let seen = farFace.rgb + (1.0 - farFace.a) * transmission * sightRadiance(sight, footprint);
    clear = vec4<f32>(clear.rgb + (1.0 - clear.a) * seen, 1.0);
  }
  return mix(vec4<f32>(solid, 1.0), clear, clarity);
}
