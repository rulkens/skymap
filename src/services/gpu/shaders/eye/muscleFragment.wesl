// eye/muscleFragment.wesl — the extraocular muscles, belly and tendon in one pass: the vertex's
// fibre frame (vertexFibre.wesl) says how far a point lies from the myotendinous junction, so red
// striated belly turns to pearly tendon over a few mm, and its melt (`tendonMelt`, which laid the
// insertion onto the globe) how far it has become sclera: there it shades exactly as
// scleraFragment.wesl does (same map read, relief and film; keep the two in step). One map read.
// Light scatters under both (`scatteredIrradiance`): red far in the belly, all three short in tendon.
// A sharp wet film lies over the tissue's own duller lobe, on a smoother normal than the tissue's.
// Detail at every scale: fascicles, fibre bundles and sheath wrinkles procedural, single fibres,
// crinkles and glints from one tiling map (group 1, buildMuscleDetail.py): 5 texture reads with the
// env reads. Each `override` is a Muscle slider of the eye bench (`muscleOverride` rows).

import package::eye::clip::backHidden;
import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::clip::endFaded;
import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;
import package::eye::light::SCLERA_DIFFUSION_MM;
import package::eye::light::ambientOcclusion;
import package::eye::light::occludedGlossyRadiance;
import package::eye::light::scatteredIrradiance;
import package::eye::sclera::ROUGHNESS_PER_SPREAD;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraReliefMm;
import package::eye::sclera::scleraSampler;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::schlick;
import package::eye::tissue::surfaceGradientDir;
import package::eye::tissue::shadeTissueLit;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;
import package::eye::tissue::valueNoise3;
import package::eye::tissue::wrapCell;
import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// R slope across the fibres (single fibres), G slope along them (the sheath's crinkles), both
// 128 = flat; B the creases' occlusion between fibres; A the glint mask. A 1-texel flat stand-in
// until it lands.
@group(1) @binding(0) var muscleDetail: texture_2d<f32>;
@group(1) @binding(1) var muscleDetailSampler: sampler;

// Linear albedo. Living belly: crimson, between the half-deoxygenated (0.23, 0.04, 0.06) and the
// oxygenated (0.40-0.58, 0.04-0.12, 0.06-0.16) estimates from Jacques 2013 / Bergmann 2021's optics
// [M: the point between, matched to the surgery photos]; the perimysium between fascicles pale
// pink [M]; tendon pearly white, faintly pink, near the sclera [M].
const BELLY_ALBEDO = vec3<f32>(0.30, 0.035, 0.04);
const PERIMYSIUM_ALBEDO = vec3<f32>(0.36, 0.08, 0.08);
const TENDON_ALBEDO = vec3<f32>(0.70, 0.65, 0.62);
// A fascicle's shade varies by this share, slowly along it: low contrast, as in the photos [M].
const FASCICLE_SHADE_SPREAD: f32 = 0.15;
// How far light spreads under the belly, mm, R G B: 1 / sqrt(3 mua (mua + mus')) [S: 2.7-5.9 /
// 0.4-0.9 / 0.5-0.9 from Bergmann 2021 and Jacques 2013 with haemoglobin after Prahl]; tendon's
// collagen takes the sclera's (Bashkatov 2009, its absorption borrowed). The section's curvature
// radius, one for every part [M: a belly ~3 x 10 mm], turns it into an angle round the curve, and
// the relief's grooves (fascicle-wide [S: 0.3-1 mm]) keep width / (width + length) of their shading.
override BELLY_DIFFUSION_R_MM: f32 = 3.0;
override BELLY_DIFFUSION_GB_MM: f32 = 0.6;
const SECTION_CURVATURE_MM: f32 = 6.0;
const GROOVE_WIDTH_MM: f32 = 0.8;
// Fascicles round the section: ~0.8 mm wide on a belly ~25 mm round [S: EOM fascicles 0.3–1 mm];
// fibre bundles within, ~0.15 mm [M]; tendon collagen bundles ~0.4 mm, full length [S:
// hamstring-tendons-harvested-fibre-bundles-pmc13595184-fig1, 0.3-1 mm], wavering a little across
// (`fibrePhase`) [M]. Integers: the counts close round the section.
override FASCICLES_ROUND: f32 = 30.0;
override BUNDLES_ROUND: f32 = 160.0;
const TENDON_FIBRES_ROUND: f32 = 60.0;
// Along the muscle: a fascicle's shade drifts over ~10 mm, 10-20 times its width [S: beef-flank-
// steak-fibre-grain-fresh-animal-commons-pannet, bands stretched along], its course weaves by a
// third of its width over ~11 mm, twice round the section (integer, seamless).
const FASCICLE_SHADE_MM: f32 = 10.0;
const WEAVE_MM: f32 = 11.0;
const WEAVE_FASCICLES: f32 = 0.35;
const WEAVE_ROUND: f32 = 2.0;
// Fascicle widths vary: their boundaries drift by up to this many fascicles, a noise 12 cells round
// and FASCICLE_SHADE_MM along, so no groove runs straight.
const WIDTH_JITTER: f32 = 0.7;
const JITTER_ROUND: f32 = 12.0;
// Relief heights, mm: grooves of the perimysium (rounded bundles, ~10 degrees at their flanks
// [S: beef flank photo]), the creases between fibre bundles (~0.25 rad at their flanks, ibid.),
// tendon fibres. A groove's cavity occludes up to GROOVE_OCCLUSION of its light, diffuse and wet
// reflection alike, deepest in the deepest grooves: the perimysium reads as a dark shadow line, a
// bundle crease as a fainter one, BUNDLE_OCCLUSION at its deepest [S: beef flank photo; M: shares].
override FASCICLE_RELIEF_MM: f32 = 0.05;
override BUNDLE_RELIEF_MM: f32 = 0.023;
const TENDON_RELIEF_MM: f32 = 0.006;
override GROOVE_OCCLUSION: f32 = 0.3;
override BUNDLE_OCCLUSION: f32 = 0.4;
// Bundle creases sink by a random share of the relief each; a bundle's shade drifts by this share
// along it over BUNDLE_SHADE_MM, ~15 times its width: streaks, not blotches [M: beef flank photo].
const BUNDLE_DEPTH = vec2<f32>(0.5, 1.5);
const BUNDLE_SHADE_SPREAD: f32 = 0.12;
const BUNDLE_SHADE_MM: f32 = 2.5;
// The fine map: FIBRES_PER_TILE fibres across a tile DETAIL_TILE_MM wide, the tile DETAIL_STRETCH
// times as long along them; a whole count of tiles round a belly BELLY_ROUND_MM round (the counts'
// girth, eye bench MUSCLE_SECTION_ROUND_MM), so it closes. Its slopes tilt the surface by up to
// FIBRE_TILT across and CRINKLE_TILT along, its creases occlude up to FINE_OCCLUSION of the crease
// darkness, and a glint narrows the tissue lobe by GLINT_SHARPNESS [M: beef flank photo, scaled by
// fascicle width]. Its uv drifts by up to DETAIL_SHIFT tiles over the sheath's undulation and a
// noise in DETAIL_SHIFT_MM cells, so the tile never repeats in step.
override DETAIL_TILE_MM: f32 = 0.9;
const DETAIL_STRETCH: f32 = 4.0;
const FIBRES_PER_TILE: f32 = 20.0;
const BELLY_ROUND_MM: f32 = 24.0;
const FIBRE_TILT: f32 = 0.4;
const CRINKLE_TILT: f32 = 0.5;
const FINE_OCCLUSION: f32 = 0.5;
const DETAIL_SHIFT: f32 = 0.6;
const DETAIL_SHIFT_MM: f32 = 3.0;
override FIBRE_STRENGTH: f32 = 2.25;
override GLINT_SHARPNESS: f32 = 0.65;
// The wet sheath wrinkles at every scale [M: beef flank photo; the owner's relief sample]: folds
// WRINKLE_SCALE_MM apart and main wrinkles FOLD_OCTAVE times closer, both across the fibres; cross
// wrinkles CROSS_OCTAVE times closer still, leaning off the fibres by atan(CROSS_LEAN) one way or the
// other by region, so the sets meet at ~60 degrees in small diamonds; the map's crinkles below. Each
// set is the zero lines of value noise stretched WRINKLE_ELONGATION times along them (across sets
// add a FORK_OCTAVE finer octave and wander by WRINKLE_WANDER spacings): forking and merging, and
// sinking in and out over a line's length and from line to line (WRINKLE_SHOWN of a noise), so
// short. WRINKLE_RELIEF_MM deep (folds, main, cross); CREASE_OCCLUSION darkens the deepest floors.
override WRINKLE_STRENGTH: f32 = 0.55;
override FOLD_STRENGTH: f32 = 0.65;
override MAIN_STRENGTH: f32 = 0.7;
override CROSS_STRENGTH: f32 = 2.15;
override CRINKLE_STRENGTH: f32 = 1.0;
override WRINKLE_SCALE_MM: f32 = 1.4;
override CREASE_OCCLUSION: f32 = 0.1;
const FOLD_OCTAVE: f32 = 3.3;
const CROSS_OCTAVE: f32 = 2.2;
const CROSS_LEAN: f32 = 0.55;
const WRINKLE_RELIEF_MM = vec3<f32>(0.2, 0.08, 0.03);
const WRINKLE_ELONGATION: f32 = 6.0;
const WRINKLE_WANDER: f32 = 1.0;
const WRINKLE_SHOWN = vec2<f32>(0.1, 0.5);
const WRINKLE_WARP_SPACINGS: f32 = 2.5;
const FORK_OCTAVE: f32 = 2.13;
const FORK_WEIGHT: f32 = 0.35;
// A crease is a V floor CREASE_WIDTH of a spacing wide in a rounded trough CREST_WIDTH wide that
// carries CREST_SHARE of its depth. The distance to a zero line is |noise| / |gradient|, the
// gradient floored at GRADIENT_FLOOR per spacing so the noise's flat spots make no blobs. Value
// noise crosses zero about once in two cells, so its cells are ZERO_LINE_CELLS of a spacing.
const ZERO_LINE_CELLS: f32 = 0.5;
const CREASE_WIDTH: f32 = 0.06;
const CREST_WIDTH: f32 = 0.45;
const CREST_SHARE: f32 = 0.6;
const GRADIENT_FLOOR: f32 = 0.25;
// The sheath's undulation bunches the wrinkles between WRINKLE_BUNCH of their strength and shifts
// them along by up to BUNCH_SHIFT of its cell, so they crowd and loosen.
const WRINKLE_BUNCH = vec2<f32>(0.6, 1.4);
const BUNCH_SHIFT: f32 = 0.4;
// A wrinkle gathers the fibres under it into its crease, by FIBRE_PUSH of its shoulder either side,
// and kinks them sideways by up to FIBRE_KINK of its spacing: the fibres bunch in the crease, spread
// on the crest and bend where a fold crosses them. FIBRE_DISTORTION scales both (0: an overlay).
override FIBRE_DISTORTION: f32 = 1.0;
const FIBRE_PUSH: f32 = 0.2;
const FIBRE_KINK: f32 = 0.08;
// Belly to tendon over ±2.5 mm round the junction [M].
const JUNCTION_BLEND_MM: f32 = 2.5;
// Tendon to sclera as the melt, shifted by noise in blobs ~2 mm across by up to ± half in the
// middle of the ramp and not at all at its ends [M]: the blend has no straight edge, and the
// insertion line stays pure sclera.
const SHARE_NOISE_MM: f32 = 1.8;
const SHARE_NOISE_SPAN: f32 = 1.0;
// Fascicles differ: groove depth drifts along each over FASCICLE_SHADE_MM, its crest leans to one
// side (exponent 2^±skew on `across`), and its bundles (or tendon fibres) number ± a share of the
// mean and show at least a share of their strength [M: irregular, as in the hooked-belly photos].
// NO_PERIOD: a noise period no key reaches.
const RIDGE_DEPTH = vec2<f32>(0.35, 1.4);
const RIDGE_SKEW: f32 = 0.7;
const STRIA_COUNT_SPREAD: f32 = 0.35;
const BUNDLE_STRENGTH_MIN: f32 = 0.3;
const NO_PERIOD: f32 = 65536.0;
// No line runs the belly's length: each groove and bundle crease shows in runs, cells of this many mm
// along it, staggered per line, each run a random share of its cell (at least RUN_SHARE_MIN), rising
// and sinking over its first and last quarter: 10-20 times the line's spacing, en echelon
// [S: beef-flank-steak-fibre-grain-fresh-animal-commons-pannet]. Tendon fibres take no runs, only
// the striation's patches.
override FASCICLE_RUN_MM: f32 = 14.0;
override STRIA_RUN_MM: f32 = 1.9;
const RUN_SHARE_MIN: f32 = 0.5;
// A fascicle's shade meets its neighbour's over this share of a fascicle either side of their
// groove, and all the way across where the groove has sunk (the two merge) [M].
const SHADE_MEET = vec2<f32>(0.2, 0.5);
// The tissue's own lobe under the film (lobe rad, F0, unused, anisotropy; the belly's lobe and
// anisotropy are overrides): duller than the film, at TISSUE_GLOSS of water's F0 [S: ((1.337 - 1)
// / 2.337)² = 0.021; M: the share]. Tendon's lobe stretched a little across its fibres [M].
override BELLY_LOBE_RAD: f32 = 0.14;
const BELLY_F0: f32 = 0.021;
override BELLY_ANISOTROPY: f32 = 0.35;
const TENDON_SURFACE = vec4<f32>(0.1, 0.021, 0.0, 0.3);
override TISSUE_GLOSS: f32 = 0.85;
// The wet film, over belly and tendon alike: living muscle is wet all over. A sharp lobe of
// FILM_LOBE_RAD at FILM_F0 [M: water's 0.021 and the tissue interface under it], weighed by
// FILM_AMOUNT. It rides FILM_RELIEF_SHARE of the coarse relief; of the sheath's tilt it keeps
// 1 - FILM_THICKNESS of the map's; it fills every crease's V floor and keeps 1 - FILM_THICKNESS ·
// WRINKLE_FILL of each set's rounded trough (folds, main, cross) [M]: windows streak along folds.
override FILM_AMOUNT: f32 = 1.0;
override FILM_LOBE_RAD: f32 = 0.02;
override FILM_THICKNESS: f32 = 0.65;
override FILM_F0: f32 = 0.031;
const FILM_RELIEF_SHARE: f32 = 0.5;
const WRINKLE_FILL = vec3<f32>(0.2, 0.5, 0.7);
// The sheath undulates gently under the film: noise in model-space cells of this many mm, of this
// height, tilting it by up to ~0.07 rad [M], so the highlight wanders instead of running as one band.
override SHEATH_WAVE_MM: f32 = 4.6;
const SHEATH_WAVE_RELIEF_MM: f32 = 0.12;
// Fascia veil over the belly: mix(albedo, veil, 1 - exp(-depth)) [S: research's thin-layer form,
// depth ~0.2 M], not grown by the view's slant: a scattering veil lit from all sides would turn
// every rim pale, a matte velvet [M]. Its depth follows each fascicle's shade, so the belly runs
// from pale salmon to deep red in bands along the fibres, not in blotches [M: surgery photos].
const VEIL_ALBEDO = vec3<f32>(0.72, 0.36, 0.40);
override VEIL_DEPTH_MIN: f32 = 0.1;
override VEIL_DEPTH_MAX: f32 = 0.5;

// One wrinkle set at a point: the slope of its relief (per mm round the section, per mm along) and
// of its rounded shoulders alone (the film's: fluid fills the V floor), its crease floor's darkness
// (spread over the pixel, by depth) and the push on the fibres (mm, round, along).
struct Wrinkle {
  slope: vec2<f32>,
  crestSlope: vec2<f32>,
  trough: f32,
  push: vec2<f32>,
};

// How far a line (`strand`, a hash key) shows at `alongMm`: 0 between its runs, 1 mid-run. Zero
// at a run's ends, so a line's cell may change wherever the line itself is zero.
fn strandRun(strand: f32, alongMm: f32, runMm: f32) -> f32 {
  let cellAt = alongMm / runMm + hash21Hq(vec2<f32>(strand, 4.0));
  let cell = floor(cellAt);
  let share = mix(RUN_SHARE_MIN, 1.0, hash21Hq(vec2<f32>(strand, 3.0 * cell + 5.0)));
  let start = (1.0 - share) * hash21Hq(vec2<f32>(strand, 3.0 * cell + 6.0));
  let run = clamp((cellAt - cell - start) / share, 0.0, 1.0);
  return smoothstep(0.0, 0.7, sin(0.5 * TAU * run));
}

// tissue.wesl `valueNoise` (the same hashes) with its gradient: (value, d/dx, d/dy) in cells.
fn noiseGrad(point: vec2<f32>, periodX: f32) -> vec3<f32> {
  let cell = floor(point);
  let local = point - cell;
  let blend = local * local * (3.0 - 2.0 * local);
  let rate = 6.0 * local * (1.0 - local);
  let lowLeft = hash21Hq(wrapCell(cell, periodX));
  let lowRight = hash21Hq(wrapCell(cell + vec2<f32>(1.0, 0.0), periodX));
  let highLeft = hash21Hq(wrapCell(cell + vec2<f32>(0.0, 1.0), periodX));
  let highRight = hash21Hq(wrapCell(cell + vec2<f32>(1.0, 1.0), periodX));
  let bottom = mix(lowLeft, lowRight, blend.x);
  let top = mix(highLeft, highRight, blend.x);
  return vec3<f32>(mix(bottom, top, blend.y),
    rate.x * mix(lowRight - lowLeft, highRight - highLeft, blend.y), rate.y * (top - bottom));
}

// The crease on the zero lines of `noise` (value in [0, 1], gradient per mm), lines `spacingMm`
// apart, `depthMm` deep where fully `shown`; `kink` in [-1, 1] bends the fibres sideways under it.
// Over a pixel wider than its floor the floor widens and keeps its mean depth: a line, never a sparkle.
fn creaseAt(noise: vec3<f32>, spacingMm: f32, fullDepthMm: f32, shown: f32, kink: f32, footprintMm: f32) -> Wrinkle {
  let depthMm = fullDepthMm * shown;
  let steep = max(length(noise.yz), GRADIENT_FLOOR / spacingMm);
  let away = sign(noise.x - 0.5) * noise.yz / steep;
  let distMm = abs(noise.x - 0.5) / steep;
  let floorMm = CREASE_WIDTH * spacingMm;
  let filteredMm = max(floorMm, footprintMm);
  let shoulderMm = CREST_WIDTH * spacingMm;
  let vee = exp(-distMm / filteredMm) * floorMm / filteredMm;
  let shoulder = exp(-distMm * distMm / (shoulderMm * shoulderMm));
  let crestFall = depthMm * CREST_SHARE * shoulder * 2.0 * distMm / (shoulderMm * shoulderMm);
  let fall = depthMm * (1.0 - CREST_SHARE) * vee / filteredMm + crestFall;
  let gather = FIBRE_PUSH * distMm * exp(1.0 - distMm / shoulderMm);
  return Wrinkle(fall * away, crestFall * away,
    ((1.0 - CREST_SHARE) * vee + CREST_SHARE * shoulder) * depthMm / WRINKLE_RELIEF_MM.x,
    shown * (gather * away + vec2<f32>(FIBRE_KINK * spacingMm * kink * shoulder, 0.0)));
}

// A set of wrinkles across the fibres, `spacingMm` apart: two octaves wandered along by a warp.
fn acrossWrinkles(turns: f32, alongMm: f32, spacingMm: f32, depthMm: f32, seed: f32, footprintMm: f32) -> Wrinkle {
  let warpMm = WRINKLE_WARP_SPACINGS * spacingMm;
  let warpRound = max(round(BELLY_ROUND_MM / warpMm), 1.0);
  let warp = valueNoise(vec2<f32>(turns * warpRound, alongMm / warpMm + seed), warpRound);
  let cellMm = ZERO_LINE_CELLS * spacingMm;
  let wandered = (alongMm + WRINKLE_WANDER * spacingMm * (2.0 * warp - 1.0)) / cellMm + seed;
  let lineRound = max(round(BELLY_ROUND_MM / (WRINKLE_ELONGATION * cellMm)), 1.0);
  let forkRound = round(lineRound * FORK_OCTAVE);
  let coarse = noiseGrad(vec2<f32>(turns * lineRound, wandered), lineRound);
  let fine = noiseGrad(vec2<f32>(turns * forkRound, wandered * FORK_OCTAVE), forkRound);
  let value = (coarse.x + FORK_WEIGHT * fine.x) / (1.0 + FORK_WEIGHT);
  let rise = (vec2<f32>(coarse.y * lineRound / BELLY_ROUND_MM, coarse.z / cellMm)
    + FORK_WEIGHT * vec2<f32>(fine.y * forkRound / BELLY_ROUND_MM, fine.z * FORK_OCTAVE / cellMm))
    / (1.0 + FORK_WEIGHT);
  let shown = smoothstep(WRINKLE_SHOWN.x, WRINKLE_SHOWN.y,
    valueNoise(vec2<f32>(turns * lineRound, wandered * ZERO_LINE_CELLS + seed), lineRound));
  return creaseAt(vec3<f32>(value, rise), spacingMm, depthMm, shown, 2.0 * warp - 1.0, footprintMm);
}

// A set of wrinkles leaning `lean` (round per along) off the fibres, `spacingMm` apart: one octave
// sheared, so it still closes round the section.
fn leaningWrinkles(turns: f32, alongMm: f32, spacingMm: f32, depthMm: f32, lean: f32, seed: f32, footprintMm: f32) -> Wrinkle {
  let cellsRound = max(round(BELLY_ROUND_MM / (ZERO_LINE_CELLS * spacingMm)), 1.0);
  let cellMm = BELLY_ROUND_MM / cellsRound;
  let lineMm = WRINKLE_ELONGATION * cellMm;
  let noise = noiseGrad(vec2<f32>(turns * cellsRound - lean * alongMm / cellMm, alongMm / lineMm + seed), cellsRound);
  let rise = vec2<f32>(noise.y / cellMm, noise.z / lineMm - noise.y * lean / cellMm);
  let shown = smoothstep(WRINKLE_SHOWN.x, WRINKLE_SHOWN.y,
    valueNoise(vec2<f32>(turns * cellsRound - lean * alongMm / cellMm, alongMm / lineMm + seed + 37.0), cellsRound));
  return creaseAt(vec3<f32>(noise.x, rise), spacingMm, depthMm, shown, 0.0, footprintMm);
}

@fragment
fn fs(in: EyeFibreVertexOut, @builtin(front_facing) front: bool) -> @location(0) vec4<f32> {
  // The far end dissolves, so the muscle reads as running on to its origin.
  if (cutAway(in.positionMm, in.clip.xy) || endFaded(in.farEndMm, in.clip.xy)
    || backHidden(in.farEndMm, front)) {
    discard;
  }
  let point = in.positionMm;
  let normal = cutBevel(point, select(-normalize(in.normal), normalize(in.normal), front));
  let view = normalize(point - eye.cameraPosMm);
  let rawAlongMm = in.fibre.x;
  let rawTurns = in.fibre.z;
  let pointDx = dpdxFine(point);
  let pointDy = dpdyFine(point);
  let footprintMm = length(abs(pointDx) + abs(pointDy));
  // Turns jump by one across the section's seam; the wrapped step is the true one.
  let turnsDx = dpdxFine(rawTurns) - round(dpdxFine(rawTurns));
  let turnsDy = dpdyFine(rawTurns) - round(dpdyFine(rawTurns));
  let alongDx = dpdxFine(rawAlongMm);
  let alongDy = dpdyFine(rawAlongMm);
  let mmPerTurn = footprintMm / max(length(vec2<f32>(turnsDx, turnsDy)), 1e-6);
  let fibre = surfaceGradientDir(normal, pointDx, pointDy, alongDx, alongDy, normal);
  let roundDir = surfaceGradientDir(normal, pointDx, pointDy, turnsDx, turnsDy, cross(normal, fibre));

  let tendon = smoothstep(JUNCTION_BLEND_MM, -JUNCTION_BLEND_MM, in.fibre.y);
  let fascicleFade = detailFade(mmPerTurn / FASCICLES_ROUND, footprintMm);
  let bundleFade = detailFade(mmPerTurn / BUNDLES_ROUND, footprintMm);
  let tendonFade = detailFade(mmPerTurn / TENDON_FIBRES_ROUND, footprintMm);

  // The sheath's wrinkles, bunched and shifted by its undulation, each set fading before it aliases.
  let wave = valueNoise3(point / SHEATH_WAVE_MM + 17.0);
  let wrinkled = WRINKLE_STRENGTH * mix(WRINKLE_BUNCH.x, WRINKLE_BUNCH.y, wave) * (1.0 - tendon);
  let bunchedMm = rawAlongMm + BUNCH_SHIFT * SHEATH_WAVE_MM * (wave - 0.5);
  let foldMm = WRINKLE_SCALE_MM;
  let mainMm = foldMm / FOLD_OCTAVE;
  let crossMm = mainMm / CROSS_OCTAVE;
  let regionRound = max(round(BELLY_ROUND_MM / DETAIL_SHIFT_MM), 1.0);
  let region = valueNoise(vec2<f32>(rawTurns * regionRound, rawAlongMm / DETAIL_SHIFT_MM + 23.0), regionRound);
  let folds = acrossWrinkles(rawTurns, bunchedMm, foldMm, WRINKLE_RELIEF_MM.x, 31.0, footprintMm);
  let mains = acrossWrinkles(rawTurns, bunchedMm, mainMm, WRINKLE_RELIEF_MM.y, 57.0, footprintMm);
  let leanLeft = leaningWrinkles(rawTurns, bunchedMm, crossMm, WRINKLE_RELIEF_MM.z, CROSS_LEAN, 71.0, footprintMm);
  let leanRight = leaningWrinkles(rawTurns, bunchedMm, crossMm, WRINKLE_RELIEF_MM.z, -CROSS_LEAN, 83.0, footprintMm);
  let side = smoothstep(0.35, 0.65, region);
  let crosses = Wrinkle(mix(leanLeft.slope, leanRight.slope, side), mix(leanLeft.crestSlope, leanRight.crestSlope, side),
    mix(leanLeft.trough, leanRight.trough, side), mix(leanLeft.push, leanRight.push, side));
  let weights = wrinkled * vec3<f32>(FOLD_STRENGTH * detailFade(foldMm, footprintMm),
    MAIN_STRENGTH * detailFade(mainMm, footprintMm), CROSS_STRENGTH * detailFade(crossMm, footprintMm));
  let wrinkleSlope = weights.x * folds.slope + weights.y * mains.slope + weights.z * crosses.slope;
  let wrinkleTrough = dot(weights, vec3<f32>(folds.trough, mains.trough, crosses.trough));
  // The film fills the V floors and keeps less of each set's shoulders the finer the set.
  let filmKeeps = weights * (1.0 - FILM_THICKNESS * WRINKLE_FILL);
  let filmSlope = filmKeeps.x * folds.crestSlope + filmKeeps.y * mains.crestSlope + filmKeeps.z * crosses.crestSlope;
  // The fibres and the map are read where the wrinkles have pushed them, so they bend with a fold.
  let push = FIBRE_DISTORTION * (weights.x * folds.push + weights.y * mains.push + weights.z * crosses.push);
  let turns = rawTurns + push.x / BELLY_ROUND_MM;
  let alongMm = rawAlongMm + push.y;

  let weave = WEAVE_FASCICLES * sin(TAU * (alongMm / WEAVE_MM + WEAVE_ROUND * turns));
  let jitter = WIDTH_JITTER * (valueNoise(vec2<f32>(turns * JITTER_ROUND, alongMm / FASCICLE_SHADE_MM), JITTER_ROUND) - 0.5);
  let fascicleAt = turns * FASCICLES_ROUND + weave + jitter;
  let fascicle = floor(fascicleAt);
  // The fascicle's own index wraps round the section, so its hashes meet across the seam.
  let fascicleId = fascicle - FASCICLES_ROUND * floor(fascicle / FASCICLES_ROUND);
  let lean = hash21Hq(vec2<f32>(fascicleId, 1.0));
  let across = pow(max(fascicleAt - fascicle, 1e-4), exp2(RIDGE_SKEW * (2.0 * lean - 1.0)));
  let ridge = sin(0.5 * TAU * across);
  // The groove nearest, switched at the crest where (1 - ridge) is zero: its depth and run.
  let past = select(0.0, 1.0, across > 0.5);
  let boundary = fascicle + past;
  let depth = mix(RIDGE_DEPTH.x, RIDGE_DEPTH.y,
    valueNoise(vec2<f32>(boundary * 13.0 + 7.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0));
  let grooveRun = strandRun(boundary - FASCICLES_ROUND * floor(boundary / FASCICLES_ROUND), alongMm, FASCICLE_RUN_MM);
  let grooveHeight = FASCICLE_RELIEF_MM * depth * grooveRun * (ridge - 1.0) * fascicleFade;
  let shadeMeet = mix(SHADE_MEET.y, SHADE_MEET.x, grooveRun);
  let shade = mix(valueNoise(vec2<f32>((boundary - 1.0) * 13.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0),
    valueNoise(vec2<f32>(boundary * 13.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0),
    smoothstep(-shadeMeet, shadeMeet, across - past));
  // Striation comes and goes in patches and by fascicle, so no stretch of muscle reads as combed.
  let patchy = valueNoise(vec2<f32>(turns * JITTER_ROUND, alongMm / FASCICLE_SHADE_MM + 4.0), JITTER_ROUND)
    * mix(BUNDLE_STRENGTH_MIN, 1.0, hash21Hq(vec2<f32>(fascicleId, 3.0)));
  // Bundles counted across each fascicle, so their pitch follows its width; the ridge takes them to
  // zero at its edges, where the next fascicle's count and phase take over. A rounded crest per
  // cycle, creased between; each crease (keyed by fascicle and crease) sinks in runs of its own, so
  // two bundles merge where it has surfaced, and each bundle's shade drifts along it, meeting its
  // neighbour's at the crease as fascicle shades do.
  let striaCount = 1.0 + STRIA_COUNT_SPREAD * (2.0 * hash21Hq(vec2<f32>(fascicleId, 2.0)) - 1.0);
  let bundlePhase = across * striaCount * BUNDLES_ROUND / FASCICLES_ROUND + lean
    + 0.8 * valueNoise(vec2<f32>(turns * 40.0, alongMm / 2.0), 40.0);
  let bundleAcross = fract(bundlePhase);
  let bundleCrest = sin(0.5 * TAU * bundleAcross);
  let bundlePast = select(0.0, 1.0, bundleAcross > 0.5);
  let crease = 1000.0 + 64.0 * fascicleId + floor(bundlePhase) + bundlePast;
  let creaseRun = strandRun(crease, alongMm, STRIA_RUN_MM);
  let creaseSink = mix(BUNDLE_DEPTH.x, BUNDLE_DEPTH.y, hash21Hq(vec2<f32>(crease, 7.0))) * creaseRun
    * ridge * patchy * bundleFade;
  let bundles = (bundleCrest - 1.0) * creaseSink;
  let bundleMeet = mix(SHADE_MEET.y, SHADE_MEET.x, creaseRun);
  let bundleShade = mix(valueNoise(vec2<f32>((crease - 1.0) * 13.0, alongMm / BUNDLE_SHADE_MM), NO_PERIOD),
    valueNoise(vec2<f32>(crease * 13.0, alongMm / BUNDLE_SHADE_MM), NO_PERIOD),
    smoothstep(-bundleMeet, bundleMeet, bundleAcross - bundlePast));
  let fibrePhase = across * striaCount * TENDON_FIBRES_ROUND / FASCICLES_ROUND + lean
    + 0.6 * valueNoise(vec2<f32>(turns * 30.0, alongMm / 1.5), 30.0);
  let fibres = ridge * sin(TAU * fibrePhase);
  let bellyHeight = grooveHeight + BUNDLE_RELIEF_MM * bundles;
  let tendonHeight = TENDON_RELIEF_MM * fibres * patchy * tendonFade + 0.3 * grooveHeight;
  // Single fibres, crinkles and glints: the belly's fine map, one read, stretched along the fibres,
  // its derivatives the unpushed, wrapped ones so the section's seam keeps its mip. Its slopes fade
  // before they alias; its creases' darkness is the mips' own average, the same at every distance.
  let detailRound = max(round(BELLY_ROUND_MM / DETAIL_TILE_MM), 1.0);
  let detailAlongMm = DETAIL_TILE_MM * DETAIL_STRETCH;
  let detail = textureSampleGrad(muscleDetail, muscleDetailSampler,
    vec2<f32>(turns * detailRound, alongMm / detailAlongMm) + DETAIL_SHIFT * (vec2<f32>(wave, region) - 0.5),
    vec2<f32>(turnsDx * detailRound, alongDx / detailAlongMm),
    vec2<f32>(turnsDy * detailRound, alongDy / detailAlongMm));
  let fineFade = detailFade(DETAIL_TILE_MM / FIBRES_PER_TILE, footprintMm) * (1.0 - tendon);
  let slopes = (detail.xy * 255.0 - 128.0) / 127.0
    * vec2<f32>(FIBRE_TILT * FIBRE_STRENGTH, CRINKLE_TILT * CRINKLE_STRENGTH * wrinkled) * fineFade;
  // Tilts against the slopes, as the relief normal leans.
  let mapTilt = slopes.x * cross(normal, fibre) + slopes.y * fibre;
  let wrinkleTilt = wrinkleSlope.x * roundDir + wrinkleSlope.y * fibre;
  let filmTilt = (1.0 - FILM_THICKNESS) * mapTilt + filmSlope.x * roundDir + filmSlope.y * fibre;
  let melt = in.fibre.w;
  let shareNoise = SHARE_NOISE_SPAN * (valueNoise3(point / SHARE_NOISE_MM) - 0.5) * 4.0 * melt * (1.0 - melt);
  let scleraShare = clamp(melt + shareNoise, 0.0, 1.0);
  let scleraTexel = textureSample(scleraMap, scleraSampler, scleraMapUv(point));
  let muscleHeight = mix(bellyHeight, tendonHeight, tendon) + SHEATH_WAVE_RELIEF_MM * wave;
  let relief = tissueRelief(point, normal, mix(muscleHeight, scleraReliefMm(scleraTexel), scleraShare));
  let spread = length(fwidth(relief));
  // The tissue takes the whole relief; the film rides the coarse share and what its fill leaves.
  let detailed = normalize(relief - mapTilt - wrinkleTilt);
  let filmNormal = normalize(mix(normal, relief, FILM_RELIEF_SHARE) - filmTilt);

  let groove = (1.0 - ridge) * (1.0 - ridge) * depth * grooveRun * fascicleFade;
  let bellyAlbedo = mix(BELLY_ALBEDO * (1.0 + FASCICLE_SHADE_SPREAD * (2.0 * shade - 1.0) * fascicleFade
    + BUNDLE_SHADE_SPREAD * (2.0 * bundleShade - 1.0) * bundleFade), PERIMYSIUM_ALBEDO, 0.25 * groove);
  let veil = 1.0 - exp(-mix(VEIL_DEPTH_MIN, VEIL_DEPTH_MAX, shade));
  let tendonAlbedo = TENDON_ALBEDO * (1.0 - 0.05 * (0.5 + 0.5 * fibres) * tendonFade - 0.04 * shade * fascicleFade);
  let albedo = mix(mix(bellyAlbedo, VEIL_ALBEDO, veil), tendonAlbedo, tendon);
  let bellySurface = vec4<f32>(BELLY_LOBE_RAD, BELLY_F0, 0.0, BELLY_ANISOTROPY);
  let surface = mix(bellySurface, TENDON_SURFACE, tendon);
  // The tendon keeps its grooves' 0.3 share of relief, so of their cavity; bundle, fibre and wrinkle
  // creases are the belly's. Each scale darkens its own creases, so the shares multiply. The film
  // fills the fine creases, so its reflection skips their cavity.
  let grooveCavity = 1.0 - GROOVE_OCCLUSION / RIDGE_DEPTH.y * (1.0 - ridge) * depth * grooveRun * fascicleFade
    * mix(1.0, 0.3, tendon);
  let bundleCavity = 1.0 - BUNDLE_OCCLUSION / BUNDLE_DEPTH.y * (1.0 - bundleCrest) * (1.0 - bundleCrest)
    * creaseSink * (1.0 - tendon);
  let fineCavity = 1.0 - CREASE_OCCLUSION * FINE_OCCLUSION * detail.z * (1.0 - tendon);
  let wrinkleCavity = 1.0 - CREASE_OCCLUSION * min(wrinkleTrough, 1.0);
  let filmCavity = grooveCavity * bundleCavity * wrinkleCavity;
  let cavity = filmCavity * fineCavity;
  let lobe = surface.x * (1.0 - GLINT_SHARPNESS * detail.w * fineFade);
  let tissueF0 = surface.y * TISSUE_GLOSS;
  let tissue = Tissue(albedo * cavity, lobe, tissueF0 * cavity, 0.0, surface.w, fibre);
  let bellyDiffusionMm = vec3<f32>(BELLY_DIFFUSION_R_MM, BELLY_DIFFUSION_GB_MM, BELLY_DIFFUSION_GB_MM);
  let diffusionMm = mix(bellyDiffusionMm, SCLERA_DIFFUSION_MM, tendon);
  // Baked before the melt sank the insertion: there the tendon is sclera, which the tendon no
  // longer buries (the bake leaves laid triangles out), so its occlusion fades out with the melt.
  // It is the muscle's share of the room's light, mm and up: under the crease cavities, not twice.
  let occlusion = mix(ambientOcclusion(in.occlusion), 1.0, melt);
  // The veil scatters within its own thin layer, so its share of the diffuse sees the whole relief,
  // every wrinkle's shading included; the belly under it scatters its fine relief away.
  let veilShare = (1.0 - tendon) * veil * VEIL_ALBEDO / max(albedo, vec3<f32>(1e-4));
  let irradiance = mix(scatteredIrradiance(point, normal, detailed, diffusionMm / SECTION_CURVATURE_MM,
    GROOVE_WIDTH_MM / (GROOVE_WIDTH_MM + diffusionMm), occlusion),
    scatteredIrradiance(point, normal, detailed, vec3<f32>(0.0), vec3<f32>(1.0), occlusion), veilShare);
  // A rough sheen's rim stays dim (`schlickTo`); the lobe is GGX alpha, its root the roughness.
  let rimCap = cavity * max(1.0 - sqrt(lobe), tissueF0);
  let under = shadeTissueLit(point, normal, detailed, view, tissue, length(fwidth(detailed)), false, irradiance,
    rimCap, occlusion);
  // The film reflects what it does not let through: over the tissue, energy kept.
  let filmWidened = length(fwidth(filmNormal)) * ROUGHNESS_PER_SPREAD;
  let filmLobe = sqrt(FILM_LOBE_RAD * FILM_LOBE_RAD + filmWidened * filmWidened);
  let film = FILM_AMOUNT * schlick(FILM_F0, max(dot(-view, filmNormal), 0.0));
  let filmLight = filmCavity * occludedGlossyRadiance(point, reflect(view, filmNormal), filmLobe, occlusion);
  let radiance = mix(under, filmLight, film);
  let onGlobe = scleraRadiance(point, normal, relief, view, scleraTexel, footprintMm, spread, occlusion);
  return vec4<f32>(mix(radiance, onGlobe, scleraShare), 1.0);
}
