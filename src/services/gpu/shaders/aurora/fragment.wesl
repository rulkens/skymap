// aurora/fragment.wesl — shader-math file, over the usual comment budget on that basis. The
// auroral curtains after Lawlor & Genetti 2011, "Interactive Volume Rendering Aurora on the GPU":
// emission at a point = a 2D curtain footprint times a height profile, purely emissive, summed
// along the view ray inside the auroral shell. The footprint is the dye of a fluid simulation,
// baked in the band's own coordinates (around the oval x across the band x how far the fluid has run);
// NOAA's forecast grid places the band, lights it and says how wound up each stretch is. The
// curtains' shapes are generated, not observed.
//
// Texture reads: per ray, the scene depth, the jitter mask and one transmittance lookup; per march
// step, the band field, the band footprint (the dye) and the height profiles, plus two pleat-strip taps
// where a pixel is narrower than PLEAT_FAR_KM only (and two loads of the band table, a buffer).

import package::aurora::io::VSOut;
import package::aurora::io::AuroraUniforms;
import package::aurora::io::FOOTPRINT_TOP;
import package::aurora::io::DYE_REACH_CELLS;
import package::aurora::io::FINE_CELLS;
import package::aurora::io::SWING_SHARE;
import package::lib::math::TAU;
import package::lib::math::PI;
import package::lib::util::raySphere;
import package::lib::sceneDepthRay::FAR_DEPTH;
import package::lib::sceneDepthRay::sceneRayDistance;
import package::atmosphere::scattering::sampleTransmittanceToTop;

// Codes of AURORA_DEBUG_VIEWS (auroraDebugViews.constants.ts), in its order.
const VIEW_FINAL: u32 = 0u;
const VIEW_OUTLINE: u32 = 1u;
const VIEW_ARCS: u32 = 2u;
// The march draws as usual in this one: the band preview pass lays its strip over the scene.
const VIEW_FLUID: u32 = 3u;
const VIEW_FOOTPRINT: u32 = 4u;
const VIEW_DISTANCE: u32 = 5u;
const VIEW_HEIGHT_PROFILE: u32 = 6u;
const VIEW_STEP_COUNT: u32 = 7u;

// The paper's step inside a curtain; it grows with distance once a pixel spans more than this.
const FINE_STEP_KM: f32 = 2.0;
const MAX_STEP_KM: f32 = 200.0;
// The band's coordinates are not quite metric (the oval is not a circle of the baked size, and
// the stage varies along it), so a step takes less than the whole distance.
const SKIP_SAFETY: f32 = 0.7;
const MAX_STEPS: i32 = 256;
// Flipbook frames one pleat loop plays through; activity picks where in the flipbook it starts.
const LOOP_WINDOW_FRAMES: f32 = 8.0;
// The lower fringe's colour gives way to green over these heights, about where deposition peaks.
const FRINGE_BOTTOM_KM: f32 = 92.0;
const FRINGE_TOP_KM: f32 = 106.0;
// A curtain's thickness (the Gaussian's 1/e half width), as the paper's "a few km".
const SHEET_KM: f32 = 1.4;
// A pixel narrower than the first (km at the sample) sees the pleat strip, wider than the second
// a plain sheet: the pleats are a close view's detail, and from orbit a curtain is a smooth ribbon.
const PLEAT_NEAR_KM: f32 = 0.6;
const PLEAT_FAR_KM: f32 = 1.6;
// The share of a pleated curtain's light that stays an even sheet, so it never breaks into posts.
const PLEAT_FLOOR: f32 = 0.3;
// Rays: where the dye is brighter than the first value (fully at the second) a curtain
// stands taller, in uneven posts along its length, up to this many times its usual height.
const RAY_FROM: f32 = 0.5;
const RAY_FULLY: f32 = 1.0;
const RAY_STRETCH: f32 = 2.5;
// A curtain's light is the dye. The thin pleated sheet on its centre line is a close view's
// detail: whole nearer the eye than the first distance, gone past the second.
const SHEET_NEAR_KM: f32 = 120.0;
const SHEET_FAR_KM: f32 = 260.0;
// The dye is a grid of texels: inside it a step crosses at most this much ground, about half
// of one.
const DYE_STEP_KM: f32 = 2.5;
// Light per km. None of the three is measured: a curtain where its dye is 1; the
// broad diffuse aurora, an illustration scaled from the forecast's probability so the oval
// shows from orbit where km-thin sheets vanish; and the red line.
const BODY: f32 = 0.065;
const DIFFUSE: f32 = 0.009;
const RED: f32 = 0.00025;
// The diffuse and red layers' Gaussian half widths, in band widths (the grid's standard deviation).
const DIFFUSE_WIDTHS: f32 = 1.3;
const RED_WIDTHS: f32 = 1.8;
// Light is smooth along a curtain but not in height: where there is any, a step may climb or
// drop no more than this at the deposition peak, more higher up where the profiles are broad.
const SOFT_FLOOR: f32 = 0.001;
const SOFT_CLIMB_KM: f32 = 3.0;
const SOFT_CLIMB_GROWTH: f32 = 0.2;
const SOFT_CLIMB_FROM_KM: f32 = 115.0;
// A ray skimming the shell climbs slowly; its steps are held to this.
const SOFT_STEP_KM: f32 = 60.0;
// Where the forecast lights nothing a step this long cannot miss a lit stretch: sectors are wider.
const DARK_STEP_KM: f32 = 100.0;
// Debug views drape on this height, near the deposition peak.
const DRAPE_HEIGHT_KM: f32 = 105.0;
const DISTANCE_VIEW_KM: f32 = 300.0;

@group(0) @binding(0) var<uniform> aurora: AuroraUniforms;
@group(0) @binding(1) var sceneDepth: texture_depth_2d;
// 360x181 equirect, row 0 = north pole, u = 0.5 the prime meridian; probability 0..1. Debug only.
@group(0) @binding(2) var ovalTex: texture_2d<f32>;
// Trilinear; repeats along x (longitude, round the band, along the strip), clamps elsewhere.
@group(0) @binding(3) var wrapSampler: sampler;
// The pleat strip: x along a curtain (repeats), y across it, z from smooth to turbulent.
@group(0) @binding(4) var flipbook: texture_3d<f32>;
// N x 1, shellBottomKm (first texel centre) to shellTopKm (last): r the deposition, g the red line.
@group(0) @binding(5) var profileTex: texture_2d<f32>;
@group(0) @binding(6) var lutSampler: sampler;
@group(0) @binding(7) var transmittanceLut: texture_2d<f32>;
@group(0) @binding(8) var jitterMask: texture_2d<f32>;
// OvalBandTable.table (OvalBandTable.d.ts holds the layout).
@group(0) @binding(9) var<storage, read> bandTable: array<vec4<f32>>;
// AuroraBand.field: signed and unsigned km to the nearest centre line, then cos and sin of its
// pleat phase. x round the band (repeats), y across it, z the flow's stage.
@group(0) @binding(10) var bandField: texture_3d<f32>;
// AuroraBand.footprint, same coordinates at FINE_CELLS texels a cell: r the dye, as its square
// root; b how far the nearest dye is (aurora/io.wesl).
@group(0) @binding(11) var bandFootprint: texture_3d<f32>;

// A point of the sphere in the band's coordinates, with what the forecast says there.
struct BandPoint {
  // Into the band textures.
  coord: vec3<f32>,
  // Distance from the band's ridge along the ground, km; positive away from the oval's centre.
  offsetKm: f32,
  widthKm: f32,
  strength: f32,
  activity: f32,
  // True km per band km round the oval, at most 1.
  metric: f32,
}

// 'stage' is 0..1 through the flow's stages; texel centres, so 0 is exactly the first.
fn stageCoord(stage: f32) -> f32 {
  return (0.5 + stage * (aurora.bandSize.z - 1.0)) / aurora.bandSize.z;
}

// 'direction' is a unit vector from Earth's centre. Curtains hang along the local vertical (the
// paper's simplification; real ones follow the tilted field lines).
fn bandAt(direction: vec3<f32>) -> BandPoint {
  let hemisphere = u32(direction.z < 0.0);
  let centre = aurora.ovalCentre[hemisphere].xyz;
  // atan2 of cross and dot, not acos: exact near the oval's centre too.
  let chartKm = atan2(length(cross(direction, centre)), dot(direction, centre)) * aurora.earthRadiusKm;
  let turn = fract(atan2(
    dot(direction, aurora.ovalNorth[hemisphere].xyz),
    dot(direction, aurora.ovalEast[hemisphere].xyz),
  ) / TAU);
  let sector = turn * aurora.sectors;
  let lowSector = min(u32(sector), u32(aurora.sectors) - 1u);
  let row = hemisphere * (u32(aurora.sectors) + 1u) + lowSector;
  let forecast = mix(bandTable[row], bandTable[row + 1u], sector - f32(lowSector));

  var band: BandPoint;
  band.offsetKm = chartKm - forecast.x;
  band.widthKm = forecast.y;
  band.strength = forecast.z;
  band.activity = forecast.w;
  let stage = clamp(forecast.w * (1.0 - SWING_SHARE) + SWING_SHARE * aurora.bandSwing, 0.0, 1.0);
  band.coord = vec3<f32>(
    // The south reads the pattern from another place, so the two ovals are not twins.
    turn * aurora.bandTiles + aurora.bandDriftTiles + 0.37 * f32(hemisphere),
    band.offsetKm / (aurora.bandSize.y * aurora.bandCellKm) + 0.5,
    stageCoord(stage),
  );
  band.metric = min(TAU * chartKm / (aurora.bandTiles * aurora.bandSize.x * aurora.bandCellKm), 1.0);
  return band;
}

// The pleat strip's electron flux at a point of a curtain, 0..1, at this frame's place in its
// loop. 'along' is in strip lengths, 'signedKm' the distance from the curtain's centre line.
fn stripFlux(along: f32, signedKm: f32, activity: f32) -> f32 {
  let across = signedKm / aurora.stripAcrossKm + 0.5;
  let frames = f32(textureDimensions(flipbook).z);
  // Texel centres: frame f sits at (f + 0.5) / frames.
  let windowStart = (0.5 + activity * (frames - 1.0 - LOOP_WINDOW_FRAMES)) / frames;
  let window = LOOP_WINDOW_FRAMES / frames;
  let slide = along + aurora.driftStrips;
  let first = textureSampleLevel(
    flipbook, wrapSampler, vec3<f32>(slide, across, windowStart + aurora.curtainLoop.x * window), 0.0,
  ).r;
  let second = textureSampleLevel(
    flipbook, wrapSampler, vec3<f32>(slide, across, windowStart + aurora.curtainLoop.y * window), 0.0,
  ).r;
  return mix(first, second, aurora.curtainLoop.z) * step(abs(across - 0.5), 0.5);
}

// r: relative deposition (green and fringe); g: the red line. Zero outside the shell.
fn heightProfiles(heightKm: f32) -> vec2<f32> {
  let span = (heightKm - aurora.shellBottomKm) / (aurora.shellTopKm - aurora.shellBottomKm);
  let texels = f32(textureDimensions(profileTex).x);
  let coord = (span * (texels - 1.0) + 0.5) / texels;
  let inShell = step(0.0, span) * step(span, 1.0);
  return textureSampleLevel(profileTex, lutSampler, vec2<f32>(coord, 0.5), 0.0).rg * inShell;
}

fn emissionColour(heightKm: f32) -> vec3<f32> {
  return mix(aurora.fringeRgb, aurora.greenRgb, smoothstep(FRINGE_BOTTOM_KM, FRINGE_TOP_KM, heightKm));
}

// The thin sheet's cross-section, for samples 'footprintKm' apart. It is about a km thick, so a
// coarser march would step over it and draw dots: it is widened to the sample spacing at the
// same total light. 'field' is a bandField texel. Two neighbouring curtains' signed distances
// cross zero midway between them when interpolated; the unsigned distance does not, and tells
// that false sheet from a real one.
fn sheetAt(field: vec4<f32>, footprintKm: f32) -> f32 {
  let spreadKm = max(SHEET_KM, 0.7 * footprintKm);
  let genuine = 1.0 - smoothstep(0.9, 1.6, (field.y - abs(field.x)) / aurora.bandCellKm);
  return exp(-field.x * field.x / (spreadKm * spreadKm)) * (SHEET_KM / spreadKm) * genuine;
}

struct Emission {
  // Per km of path at unit intensity.
  rgb: vec3<f32>,
  // How far the next sample may safely lie, km, as far as the dye is concerned; none inside it.
  reachKm: f32,
  // All light here, in the dye's units: where there is some, steps are held short in height.
  soft: f32,
  heightKm: f32,
  // How much of the thin sheet is drawn here, 0..1.
  sheets: f32,
}

// 'footprintKm' is the spacing of the samples, 'pixelKm' a pixel's width here, 'eyeKm' how far
// the eye is.
fn emissionAt(positionKm: vec3<f32>, footprintKm: f32, pixelKm: f32, eyeKm: f32) -> Emission {
  let radiusKm = length(positionKm);
  let band = bandAt(positionKm / radiusKm);
  let field = textureSampleLevel(bandField, wrapSampler, band.coord, 0.0);
  let light = textureSampleLevel(bandFootprint, wrapSampler, band.coord, 0.0);
  let dye = light.r * light.r * FOOTPRINT_TOP;
  let halfAcrossKm = 0.5 * aurora.bandSize.y * aurora.bandCellKm;
  let lit = band.strength * step(abs(band.offsetKm), halfAcrossKm);

  var emission: Emission;
  emission.sheets = 1.0 - smoothstep(SHEET_NEAR_KM, SHEET_FAR_KM, eyeKm);
  var sheet = sheetAt(field, footprintKm);
  // The posts ride on the pleat phase of the nearest line, which the fluid carries with the
  // dye, so they keep their place on the curtain and slide with the pleats; the nested sine
  // spaces them unevenly.
  let labelPhase = atan2(field.w, field.z);
  let phase = labelPhase + TAU * aurora.driftStrips;
  let posts = pow(0.5 + 0.5 * sin(5.0 * phase + 2.0 * sin(2.0 * phase)), 3.0);
  let rays = posts * smoothstep(RAY_FROM, RAY_FULLY, dye);
  // The pleats: only a close view resolves them, and only then are they read.
  if (pixelKm < PLEAT_FAR_KM) {
    let pleats = stripFlux(labelPhase / TAU, field.x, band.activity)
      * (1.0 - smoothstep(0.9, 1.6, (field.y - abs(field.x)) / aurora.bandCellKm));
    let pleated = mix(pleats, sheet, PLEAT_FLOOR);
    sheet = mix(pleated, sheet, smoothstep(PLEAT_NEAR_KM, PLEAT_FAR_KM, pixelKm));
  }
  let diffuseAcross = band.offsetKm / (DIFFUSE_WIDTHS * band.widthKm + 1.0);
  let redAcross = band.offsetKm / (RED_WIDTHS * band.widthKm + 1.0);
  let diffuse = band.strength * exp(-diffuseAcross * diffuseAcross);
  // The red line's emitting state lasts about two minutes, so its light is smeared: it follows
  // the broad band, never the sharp sheets. The paper leaves this layer out (it needs the long
  // lifetime modelled); it is in because every photograph from orbit shows it over the green.
  let red = band.strength * exp(-redAcross * redAcross);
  // The root: the sheet dims less than the dye where that is faint, and stays a line.
  let curtain = lit * BODY * aurora.brightness
    * (dye + aurora.strandGain * emission.sheets * sqrt(dye) * sheet);

  emission.heightKm = radiusKm - aurora.earthRadiusKm;
  // A ray is the same profile drawn out upward from the fringe; where the dye is faint 'rays' is 0.
  let profileKm = FRINGE_TOP_KM + (emission.heightKm - FRINGE_TOP_KM)
    / (1.0 + RAY_STRETCH * rays * step(FRINGE_TOP_KM, emission.heightKm));
  let profiles = heightProfiles(profileKm);
  emission.rgb = emissionColour(emission.heightKm) * (profiles.r * (curtain + DIFFUSE * diffuse))
    + aurora.redRgb * (profiles.g * RED * red);
  emission.soft = curtain + DIFFUSE * diffuse + RED * red;
  // Kept two texels short of the dye, for the texture's filtering.
  let dyeKm = (light.b * DYE_REACH_CELLS - 2.0) * (aurora.bandCellKm / FINE_CELLS) * band.metric * SKIP_SAFETY;
  emission.reachKm = max(
    max(dyeKm, abs(band.offsetKm) - halfAcrossKm),
    DARK_STEP_KM * step(band.strength, 0.0),
  );
  return emission;
}

struct March {
  glow: vec3<f32>,
  steps: i32,
}

// Steps by the distance to the nearest dye but samples at every step: the paper found a
// branch that skips the sampling slower than sampling everywhere (section 3.2). A ray that runs
// along a curtain to the limb would spend its whole budget on fine steps and leave the rest of
// its path dark, a hole in the sky: no step is shorter than the path left over the steps left,
// so every ray reaches its end, and the thin sheets widen to that spacing as to any other.
fn marchSegment(
  rayDir: vec3<f32>,
  startKm: f32,
  endKm: f32,
  jitter: f32,
  pixelAngle: f32,
  // Samples farther than this have the lower atmosphere in front of them.
  dimFromKm: f32,
  transmittance: vec3<f32>,
  budget: i32,
  // What the same budget must still cover after this segment.
  beyondKm: f32,
) -> March {
  var march: March;
  march.glow = vec3<f32>(0.0);
  march.steps = 0;
  var alongKm = startKm + jitter * max(FINE_STEP_KM, startKm * pixelAngle);
  while (march.steps < budget && alongKm < endKm) {
    let spareKm = (endKm - alongKm + beyondKm) / f32(max(budget - march.steps, 1));
    let fineKm = max(max(FINE_STEP_KM, alongKm * pixelAngle), spareKm);
    let positionKm = aurora.camPosKm + alongKm * rayDir;
    let emission = emissionAt(positionKm, fineKm, alongKm * pixelAngle, alongKm);
    let slant = max(abs(dot(rayDir, normalize(positionKm))), 0.02);
    var stepKm = clamp(emission.reachKm, fineKm, MAX_STEP_KM);
    let high = SOFT_CLIMB_GROWTH * max(emission.heightKm - SOFT_CLIMB_FROM_KM, 0.0);
    // Inside the dye, away from the eye: by the ground crossed, which a steep ray crosses
    // little of; more of it high up, where the light is faint.
    if (emission.reachKm <= 0.0 && emission.sheets <= 0.0) {
      stepKm = max(fineKm, (DYE_STEP_KM + high) / sqrt(max(1.0 - slant * slant, 0.0025)));
    }
    if (emission.soft > SOFT_FLOOR) {
      let climbKm = SOFT_CLIMB_KM + high;
      stepKm = min(stepKm, max(min(climbKm / slant, SOFT_STEP_KM), FINE_STEP_KM));
    }
    stepKm = min(max(stepKm, spareKm), endKm - alongKm);
    let dim = select(vec3<f32>(1.0), transmittance, alongKm > dimFromKm);
    march.glow += emission.rgb * dim * stepKm;
    alongKm += max(stepKm, 0.01);
    march.steps += 1;
  }
  return march;
}

// Whether a screen point lies in an inset; 'local' receives its 0..1 position inside it.
fn insetAt(uv: vec2<f32>, origin: vec2<f32>, size: vec2<f32>, local: ptr<function, vec2<f32>>) -> bool {
  *local = (uv - origin) / size;
  return all(*local >= vec2<f32>(0.0)) && all(*local <= vec2<f32>(1.0));
}

// A centre line of the band field as a line 'widthKm' wide.
fn centreLine(field: vec4<f32>, widthKm: f32) -> f32 {
  let genuine = 1.0 - smoothstep(0.9, 1.6, (field.y - abs(field.x)) / aurora.bandCellKm);
  return (1.0 - smoothstep(0.5 * widthKm, widthKm, abs(field.x))) * genuine;
}

// The two height profiles, left to right over the shell, on three decades like the paper's
// figure 7: the deposition filled with each height's own colour, the red line over it.
fn heightProfileInset(local: vec2<f32>) -> vec3<f32> {
  let heightKm = mix(aurora.shellBottomKm, aurora.shellTopKm, local.x);
  let profiles = heightProfiles(heightKm);
  let levels = vec2<f32>(1.0) + log(max(profiles, vec2<f32>(1e-6))) / log(1000.0);
  let under = step(vec2<f32>(1.0 - local.y), levels);
  return 0.4 * max(emissionColour(heightKm) * under.x, aurora.redRgb * under.y) + vec3<f32>(0.02);
}

// A debug view draped on the sphere at DRAPE_HEIGHT_KM. Kept dim: bright debug colours bloom.
fn drapedView(view: u32, direction: vec3<f32>, distanceKm: f32, pixelAngle: f32) -> vec3<f32> {
  let band = bandAt(direction);
  let latitude = asin(clamp(direction.z, -1.0, 1.0));
  let longitude = atan2(direction.y, direction.x);
  // Texel centres: longitude L deg sits at column L + 180, latitude B deg at row 90 - B.
  let ovalUv = vec2<f32>(
    (longitude / TAU * 360.0 + 180.5) / 360.0,
    (90.5 - latitude / PI * 180.0) / 181.0,
  );
  let outline = textureSampleLevel(ovalTex, wrapSampler, ovalUv, 0.0).r;
  if (view == VIEW_OUTLINE) {
    return vec3<f32>(outline);
  }
  let inBand = step(abs(band.coord.y - 0.5), 0.5);
  let field = textureSampleLevel(bandField, wrapSampler, band.coord, 0.0);
  if (view == VIEW_FOOTPRINT) {
    let light = textureSampleLevel(bandFootprint, wrapSampler, band.coord, 0.0).r;
    return aurora.greenRgb * (0.4 * light * light * FOOTPRINT_TOP * band.strength * inBand);
  }
  if (view == VIEW_DISTANCE) {
    return vec3<f32>(0.5 * clamp(field.y / DISTANCE_VIEW_KM, 0.0, 1.0) * inBand);
  }
  // VIEW_ARCS, over a dim outline: the splines as seeded in blue, and as the flow has shaped them
  // here in yellow where the forecast lights them and dull red where it does not.
  let lineKm = max(12.0, 2.0 * distanceKm * pixelAngle);
  let seeded = textureSampleLevel(
    bandField, wrapSampler, vec3<f32>(band.coord.xy, stageCoord(0.0)), 0.0,
  );
  let shapedColour = mix(vec3<f32>(0.2, 0.02, 0.02), vec3<f32>(0.3, 0.24, 0.02), step(0.02, band.strength));
  let shaped = centreLine(field, lineKm);
  let lines = mix(vec3<f32>(0.03, 0.1, 0.3) * centreLine(seeded, lineKm), shapedColour, shaped);
  return max(vec3<f32>(0.15 * outline), lines * inBand);
}

@fragment
fn fs(in: VSOut) -> @location(0) vec4<f32> {
  // One target pixel's angle, in radians at the screen centre: the ray spans 'rayAcrossU' over uv 0..1.
  let pixelAngle = length(aurora.rayAcrossU) * abs(dpdx(in.uv.x));
  let view = u32(aurora.debugView);
  var local: vec2<f32>;
  if (view == VIEW_HEIGHT_PROFILE && insetAt(in.uv, vec2<f32>(0.25, 0.6), vec2<f32>(0.5, 0.34), &local)) {
    return vec4<f32>(heightProfileInset(local), 0.0);
  }

  let rayDir = normalize(aurora.rayBase + in.uv.x * aurora.rayAcrossU + in.uv.y * aurora.rayAcrossV);
  let centre = vec3<f32>(0.0);
  let outer = raySphere(aurora.camPosKm, rayDir, centre, aurora.earthRadiusKm + aurora.shellTopKm);
  if (outer.y <= 0.0) {
    return vec4<f32>(0.0);
  }

  // The ray ends at the ground sphere, or at whatever the sampled depth row drew (terrain, a mesh).
  var endKm = outer.y;
  let ground = raySphere(aurora.camPosKm, rayDir, centre, aurora.earthRadiusKm);
  if (ground.y > 0.0) {
    endKm = min(endKm, max(ground.x, 0.0));
  }
  let texel = vec2<i32>(in.uv * vec2<f32>(textureDimensions(sceneDepth)));
  let depth = textureLoad(sceneDepth, texel, 0);
  if (depth != FAR_DEPTH) {
    endKm = min(endKm, sceneRayDistance(in.uv, depth, aurora.depthInvMvp, aurora.depthCamPosKm));
  }

  if (view == VIEW_OUTLINE || view == VIEW_ARCS || view == VIEW_FOOTPRINT || view == VIEW_DISTANCE) {
    let drape = raySphere(aurora.camPosKm, rayDir, centre, aurora.earthRadiusKm + DRAPE_HEIGHT_KM);
    // From outside the near crossing, from below the far one.
    let drapeKm = select(drape.y, drape.x, drape.x > 0.0);
    if (drape.y <= 0.0 || drapeKm > endKm) {
      return vec4<f32>(0.0);
    }
    let direction = normalize(aurora.camPosKm + drapeKm * rayDir);
    return vec4<f32>(drapedView(view, direction, drapeKm, pixelAngle), 0.0);
  }

  // The lower atmosphere dims what lies behind it: everything, for an eye inside it; for an eye
  // above, only what the ray reaches after leaving the air again. One lookup serves both: the
  // transmittance from the ray's first point in the air (the eye, or its entry) out to the top.
  let air = raySphere(aurora.camPosKm, rayDir, centre, aurora.airTopKm);
  let airEntry = aurora.camPosKm + max(air.x, 0.0) * rayDir;
  let airRadius = length(airEntry);
  let transmittance = sampleTransmittanceToTop(
    transmittanceLut, lutSampler, aurora.airBottomKm, aurora.airTopKm,
    clamp(airRadius, aurora.airBottomKm, aurora.airTopKm), dot(airEntry, rayDir) / airRadius,
  );
  let eyeInAir = length(aurora.camPosKm) < aurora.airTopKm;
  let dimFromKm = select(select(1e30, air.y, air.y > 0.0), 0.0, eyeInAir);

  // Near crossing: outer entry to inner entry; far crossing: inner exit to outer exit. A ray that
  // misses the inner sphere has one crossing, the whole outer chord.
  let inner = raySphere(aurora.camPosKm, rayDir, centre, aurora.earthRadiusKm + aurora.shellBottomKm);
  let innerHit = inner.y > 0.0;
  let nearEnd = select(outer.y, max(inner.x, 0.0), innerHit);
  let farStart = select(outer.y, inner.y, innerHit);

  // Blue noise: turns the step banding into grain the upsample's four taps smooth out.
  let maskSize = textureDimensions(jitterMask).x;
  let maskTexel = vec2<u32>(in.clip.xy) % vec2<u32>(maskSize);
  let jitter = textureLoad(jitterMask, vec2<u32>(maskTexel.x, u32(aurora.curtainLoop.w) * maskSize + maskTexel.y), 0).r;

  let farEnd = min(outer.y, endKm);
  let near = marchSegment(
    rayDir, max(outer.x, 0.0), min(nearEnd, endKm), jitter, pixelAngle, dimFromKm, transmittance, MAX_STEPS,
    max(farEnd - farStart, 0.0),
  );
  let far = marchSegment(
    rayDir, farStart, farEnd, jitter, pixelAngle, dimFromKm, transmittance, MAX_STEPS - near.steps, 0.0,
  );
  if (view == VIEW_STEP_COUNT) {
    // Black to red to yellow to white, as the paper's figure 11 goes dark to bright; dimmed.
    let load = f32(near.steps + far.steps) / f32(MAX_STEPS);
    return vec4<f32>(0.5 * clamp(vec3<f32>(load * 3.0, load * 3.0 - 1.0, load * 3.0 - 2.0), vec3<f32>(0.0), vec3<f32>(1.0)), 0.0);
  }
  return vec4<f32>((near.glow + far.glow) * aurora.intensity, 0.0);
}
