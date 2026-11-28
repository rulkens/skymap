// eye/muscleFragment.wesl — the extraocular muscles, belly and tendon in one pass: the vertex's
// fibre frame (vertexFibre.wesl) says how far a point lies from the myotendinous junction, so red
// striated belly turns to pearly tendon over a few mm, and its melt (`tendonMelt`, which laid the
// insertion onto the globe) how far it has become sclera: there it shades exactly as
// scleraFragment.wesl does (same map read, relief and film; keep the two in step). One map read.
// Light scatters under both (`scatteredIrradiance`): red far in the belly, all three short in tendon.
// The only gloss is the wet film's one lobe: narrow, everywhere, broken into streaks by the relief.
// Detail at three scales: fascicles and fibre bundles procedural, single fibres, sheath wrinkles and
// glints from one tiling map (group 1, buildMuscleDetail.py): with the env reads, 4 texture reads.
// Each `override` is a slider of the eye bench's Muscle section (`muscleOverride` rows); the app
// keeps the defaults written here.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;
import package::eye::light::SCLERA_DIFFUSION_MM;
import package::eye::light::ambientOcclusion;
import package::eye::light::scatteredIrradiance;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraReliefMm;
import package::eye::sclera::scleraSampler;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::surfaceGradientDir;
import package::eye::tissue::shadeTissueLit;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;
import package::eye::tissue::valueNoise3;
import package::lib::math::TAU;
import package::lib::util::hash21Hq;

// R slope across the fibres (single fibres), G slope along them (the sheath's cross wrinkles), both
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
// fibre bundles within, ~0.15 mm [M]; tendon collagen bundles ~0.4 mm, straight and full length
// [S: hamstring-tendons-harvested-fibre-bundles-pmc13595184-fig1, 0.3-1 mm]. Integers: the
// counts close round the section.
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
override BUNDLE_RELIEF_MM: f32 = 0.012;
const TENDON_RELIEF_MM: f32 = 0.006;
override GROOVE_OCCLUSION: f32 = 0.7;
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
// darkness, and a glint narrows the wet lobe by GLINT_SHARPNESS [M: beef flank photo, scaled by
// fascicle width].
override DETAIL_TILE_MM: f32 = 1.0;
const DETAIL_STRETCH: f32 = 4.0;
const FIBRES_PER_TILE: f32 = 20.0;
const BELLY_ROUND_MM: f32 = 24.0;
const FIBRE_TILT: f32 = 0.4;
const CRINKLE_TILT: f32 = 0.5;
const FINE_OCCLUSION: f32 = 0.5;
override FIBRE_STRENGTH: f32 = 1.0;
override GLINT_SHARPNESS: f32 = 0.7;
// The wet sheath wrinkles across the fibres at every scale, so with the grain along them it reads
// cross-hatched [M: beef flank photo; the owner's relief sample]: folds every WRINKLE_SCALE_MM and
// main wrinkles FOLD_OCTAVE times finer, analytic (`sheathFold`, FOLD_RELIEF_MM deep), down to the
// fine map's crinkles 0.13 and 0.06 mm apart; the sheath's undulation (SHEATH_WAVE_MM) bunches them
// between WRINKLE_BUNCH of their strength. CREASE_OCCLUSION darkens every wrinkle's crease floor.
override WRINKLE_STRENGTH: f32 = 1.0;
override FOLD_STRENGTH: f32 = 1.0;
override CRINKLE_STRENGTH: f32 = 1.0;
override WRINKLE_SCALE_MM: f32 = 1.5;
override CREASE_OCCLUSION: f32 = 0.35;
const FOLD_OCTAVE: f32 = 3.3;
const FOLD_RELIEF_MM = vec2<f32>(0.06, 0.025);
const WRINKLE_BUNCH = vec2<f32>(0.35, 1.4);
// A fold is a V crease falling off over FOLD_SHARPNESS of a pitch to a rounded crest, bent by
// FOLD_WANDER pitches over warp cells FOLD_WARP_PITCHES wide (so it leans up to ~30 degrees, forks
// and merges), shown in stretches FOLD_STRETCH_PITCHES long across, between FOLD_SHOWN of its noise.
const FOLD_SHARPNESS: f32 = 0.15;
const FOLD_WANDER: f32 = 1.0;
const FOLD_WARP_PITCHES: f32 = 2.5;
const FOLD_STRETCH_PITCHES: f32 = 4.0;
const FOLD_SHOWN = vec2<f32>(0.3, 0.55);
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
// [S: beef-flank-steak-fibre-grain-fresh-animal-commons-pannet]. Tendon bundles run unbroken.
override FASCICLE_RUN_MM: f32 = 14.0;
override STRIA_RUN_MM: f32 = 2.0;
const RUN_SHARE_MIN: f32 = 0.5;
// A fascicle's shade meets its neighbour's over this share of a fascicle either side of their
// groove, and all the way across where the groove has sunk (the two merge) [M].
const SHADE_MEET = vec2<f32>(0.2, 0.5);
// The wet film's one lobe (lobe rad, F0, film, anisotropy; the belly's lobe and anisotropy are
// overrides, `bellySurface` packs them): living muscle is wet all over, and the
// film levels the tissue's micro-roughness, so a narrow lobe [M: 0.06-0.12 rad] at water's F0
// [S: ((1.337 - 1) / 2.337)² = 0.021]; the tissue's own inner reflection, F0 ~0.0007 under water,
// is dropped [D]. Tendon's lobe stretched a little across its fibres [M]. The film keeps a share of
// the relief: it rides the fascicles and fills finer bundles [M], so the highlight runs in streaks.
override BELLY_LOBE_RAD: f32 = 0.08;
const BELLY_F0: f32 = 0.021;
override BELLY_ANISOTROPY: f32 = 0.1;
const TENDON_SURFACE = vec4<f32>(0.1, 0.021, 0.0, 0.3);
const FILM_RELIEF_SHARE: f32 = 0.5;
// The sheath undulates gently under the film: noise in model-space cells of this many mm, of this
// height, tilting it by up to ~0.07 rad [M], so the highlight wanders instead of running as one band.
override SHEATH_WAVE_MM: f32 = 2.5;
const SHEATH_WAVE_RELIEF_MM: f32 = 0.12;
// Fascia veil over the belly: mix(albedo, veil, 1 - exp(-depth)) [S: research's thin-layer form,
// depth ~0.2 M], not grown by the view's slant: a scattering veil lit from all sides would turn
// every rim pale, a matte velvet [M]. Its depth follows each fascicle's shade, so the belly runs
// from pale salmon to deep red in bands along the fibres, not in blotches [M: surgery photos].
const VEIL_ALBEDO = vec3<f32>(0.72, 0.36, 0.40);
override VEIL_DEPTH_MIN: f32 = 0.1;
override VEIL_DEPTH_MAX: f32 = 0.5;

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

// How deep a sheath fold's crease lies at a point (the FOLD_ constants): 1 on its floor, 0 at the
// crests between creases, where the crease (keyed by its count) may change.
fn sheathFold(turns: f32, alongMm: f32, pitchMm: f32, seed: f32) -> f32 {
  let warpMm = FOLD_WARP_PITCHES * pitchMm;
  let warpRound = max(round(BELLY_ROUND_MM / warpMm), 1.0);
  let warp = valueNoise(vec2<f32>(turns * warpRound, alongMm / warpMm + seed), warpRound);
  let phase = alongMm / pitchMm + FOLD_WANDER * (2.0 * warp - 1.0);
  let count = round(phase);
  let crest = exp(-0.5 / FOLD_SHARPNESS);
  let crease = (exp(-abs(phase - count) / FOLD_SHARPNESS) - crest) / (1.0 - crest);
  let stretchRound = max(round(BELLY_ROUND_MM / (FOLD_STRETCH_PITCHES * pitchMm)), 1.0);
  let stretch = valueNoise(vec2<f32>(turns * stretchRound, 7.31 * count + seed), stretchRound);
  return crease * smoothstep(FOLD_SHOWN.x, FOLD_SHOWN.y, stretch);
}

@fragment
fn fs(in: EyeFibreVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let normal = cutBevel(point, normalize(in.normal));
  let view = normalize(point - eye.cameraPosMm);
  let alongMm = in.fibre.x;
  let turns = in.fibre.z;
  let pointDx = dpdxFine(point);
  let pointDy = dpdyFine(point);
  let footprintMm = length(abs(pointDx) + abs(pointDy));
  // Turns jump by one across the section's seam; the wrapped step is the true one.
  let turnsDx = dpdxFine(turns);
  let turnsDy = dpdyFine(turns);
  let turnsPerPixel = length(vec2<f32>(turnsDx - round(turnsDx), turnsDy - round(turnsDy)));
  let mmPerTurn = footprintMm / max(turnsPerPixel, 1e-6);

  let tendon = smoothstep(JUNCTION_BLEND_MM, -JUNCTION_BLEND_MM, in.fibre.y);
  let fascicleFade = detailFade(mmPerTurn / FASCICLES_ROUND, footprintMm);
  let bundleFade = detailFade(mmPerTurn / BUNDLES_ROUND, footprintMm);
  let tendonFade = detailFade(mmPerTurn / TENDON_FIBRES_ROUND, footprintMm);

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
  let alongDx = dpdxFine(alongMm);
  let alongDy = dpdyFine(alongMm);
  let fibre = surfaceGradientDir(normal, pointDx, pointDy, alongDx, alongDy, normal);
  // Single fibres, wrinkles and glints: the belly's fine map, one read, stretched along the fibres,
  // its derivatives the wrapped ones so the section's seam keeps its mip. Its slopes fade before they
  // alias; its creases' darkness is the mips' own average, the same at every distance.
  let detailRound = max(round(BELLY_ROUND_MM / DETAIL_TILE_MM), 1.0);
  let detailAlongMm = DETAIL_TILE_MM * DETAIL_STRETCH;
  let detail = textureSampleGrad(muscleDetail, muscleDetailSampler,
    vec2<f32>(turns * detailRound, alongMm / detailAlongMm),
    vec2<f32>((turnsDx - round(turnsDx)) * detailRound, alongDx / detailAlongMm),
    vec2<f32>((turnsDy - round(turnsDy)) * detailRound, alongDy / detailAlongMm));
  let fineFade = detailFade(DETAIL_TILE_MM / FIBRES_PER_TILE, footprintMm) * (1.0 - tendon);
  // The sheath's wrinkles, bunched by its undulation: folds fading as their creases near a pixel.
  let wave = valueNoise3(point / SHEATH_WAVE_MM + 17.0);
  let wrinkled = WRINKLE_STRENGTH * mix(WRINKLE_BUNCH.x, WRINKLE_BUNCH.y, wave) * (1.0 - tendon);
  let foldPitchMm = vec2<f32>(WRINKLE_SCALE_MM, WRINKLE_SCALE_MM / FOLD_OCTAVE);
  let folds = vec2<f32>(sheathFold(turns, alongMm, foldPitchMm.x, 31.0), sheathFold(turns, alongMm, foldPitchMm.y, 57.0))
    * vec2<f32>(detailFade(2.0 * FOLD_SHARPNESS * foldPitchMm.x, footprintMm),
      detailFade(2.0 * FOLD_SHARPNESS * foldPitchMm.y, footprintMm)) * FOLD_STRENGTH * wrinkled;
  let slopes = (detail.xy * 255.0 - 128.0) / 127.0
    * vec2<f32>(FIBRE_TILT * FIBRE_STRENGTH, CRINKLE_TILT * CRINKLE_STRENGTH * wrinkled) * fineFade;
  // Tilts against the slopes, as the relief normal leans (the folds' from their own height).
  let foldTilt = normal - tissueRelief(point, normal, -dot(FOLD_RELIEF_MM, folds));
  let fineTilt = slopes.x * cross(normal, fibre) + slopes.y * fibre + foldTilt;
  let melt = in.fibre.w;
  let shareNoise = SHARE_NOISE_SPAN * (valueNoise3(point / SHARE_NOISE_MM) - 0.5) * 4.0 * melt * (1.0 - melt);
  let scleraShare = clamp(melt + shareNoise, 0.0, 1.0);
  let scleraTexel = textureSample(scleraMap, scleraSampler, scleraMapUv(point));
  let muscleHeight = mix(bellyHeight, tendonHeight, tendon) + SHEATH_WAVE_RELIEF_MM * wave;
  let relief = tissueRelief(point, normal, mix(muscleHeight, scleraReliefMm(scleraTexel), scleraShare));
  let spread = length(fwidth(relief));
  // The fine tilt and the folds are the sheath's own: the diffuse and the film take all of them.
  let detailed = normalize(relief - fineTilt);
  let filmSpread = spread * FILM_RELIEF_SHARE + length(fwidth(fineTilt));

  let groove = (1.0 - ridge) * (1.0 - ridge) * depth * grooveRun * fascicleFade;
  let bellyAlbedo = mix(BELLY_ALBEDO * (1.0 + FASCICLE_SHADE_SPREAD * (2.0 * shade - 1.0) * fascicleFade
    + BUNDLE_SHADE_SPREAD * (2.0 * bundleShade - 1.0) * bundleFade), PERIMYSIUM_ALBEDO, 0.25 * groove);
  let veil = 1.0 - exp(-mix(VEIL_DEPTH_MIN, VEIL_DEPTH_MAX, shade));
  let tendonAlbedo = TENDON_ALBEDO * (1.0 - 0.05 * (0.5 + 0.5 * fibres) * tendonFade - 0.04 * shade * fascicleFade);
  let albedo = mix(mix(bellyAlbedo, VEIL_ALBEDO, veil), tendonAlbedo, tendon);
  let filmNormal = normalize(mix(normal, relief, FILM_RELIEF_SHARE) - fineTilt);
  let bellySurface = vec4<f32>(BELLY_LOBE_RAD, BELLY_F0, 0.0, BELLY_ANISOTROPY);
  let surface = mix(bellySurface, TENDON_SURFACE, tendon);
  // The tendon keeps its grooves' 0.3 share of relief, so of their cavity; bundle, fibre and wrinkle
  // creases are the belly's. Each scale darkens its own creases, so the shares multiply; a fold's
  // dark line is narrower than its crease (to the fourth).
  let grooveCavity = 1.0 - GROOVE_OCCLUSION / RIDGE_DEPTH.y * (1.0 - ridge) * depth * grooveRun * fascicleFade
    * mix(1.0, 0.3, tendon);
  let bundleCavity = 1.0 - BUNDLE_OCCLUSION / BUNDLE_DEPTH.y * (1.0 - bundleCrest) * (1.0 - bundleCrest)
    * creaseSink * (1.0 - tendon);
  let fineCavity = 1.0 - CREASE_OCCLUSION * FINE_OCCLUSION * detail.z * (1.0 - tendon);
  let foldLines = folds * folds;
  let foldCavity = 1.0 - CREASE_OCCLUSION * min(dot(foldLines, foldLines), 1.0);
  let cavity = grooveCavity * bundleCavity * fineCavity * foldCavity;
  let lobe = surface.x * (1.0 - GLINT_SHARPNESS * detail.w * fineFade);
  let tissue = Tissue(albedo * cavity, lobe, surface.y * cavity, surface.z, surface.w, fibre);
  let bellyDiffusionMm = vec3<f32>(BELLY_DIFFUSION_R_MM, BELLY_DIFFUSION_GB_MM, BELLY_DIFFUSION_GB_MM);
  let diffusionMm = mix(bellyDiffusionMm, SCLERA_DIFFUSION_MM, tendon);
  // Baked before the melt sank the insertion: there the tendon is sclera, which the tendon no
  // longer buries (the bake leaves laid triangles out), so its occlusion fades out with the melt.
  // It is the muscle's share of the room's light, mm and up: under the crease cavities, not twice.
  let occlusion = mix(ambientOcclusion(in.occlusion), 1.0, melt);
  let irradiance = scatteredIrradiance(point, normal, detailed, diffusionMm / SECTION_CURVATURE_MM,
    GROOVE_WIDTH_MM / (GROOVE_WIDTH_MM + diffusionMm), occlusion);
  // A rough sheen's rim stays dim (`schlickTo`); the lobe is GGX alpha, its root the roughness.
  let rimCap = cavity * max(1.0 - sqrt(lobe), surface.y);
  let radiance = shadeTissueLit(point, normal, filmNormal, view, tissue, filmSpread, false, irradiance, rimCap,
    occlusion);
  let onGlobe = scleraRadiance(point, normal, relief, view, scleraTexel, footprintMm, spread, occlusion);
  return vec4<f32>(mix(radiance, onGlobe, scleraShare), 1.0);
}
