// eye/muscleFragment.wesl — the extraocular muscles, belly and tendon in one pass: the vertex's
// fibre frame (vertexFibre.wesl) says how far a point lies from the myotendinous junction, so red
// striated belly turns to pearly tendon over a few mm, and its melt (`tendonMelt`, which laid the
// insertion onto the globe) how far it has become sclera: there it shades exactly as
// scleraFragment.wesl does (same map read, relief and film; keep the two in step). One map read.
// Light scatters under both (`scatteredIrradiance`): red far in the belly, all three short in tendon.
// The only gloss is the wet sheath's one lobe: dull and broad, sharp in sparse pools of fluid.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;
import package::eye::light::SCLERA_DIFFUSION_MM;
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
const BELLY_DIFFUSION_MM = vec3<f32>(3.0, 0.6, 0.6);
const SECTION_CURVATURE_MM: f32 = 6.0;
const GROOVE_WIDTH_MM: f32 = 0.8;
// Fascicles round the section: ~0.8 mm wide on a belly ~25 mm round [S: EOM fascicles 0.3–1 mm];
// fibre bundles within, ~0.15 mm [M]; tendon collagen fascicles ~0.1 mm [M]. Integers: the
// counts close round the section.
const FASCICLES_ROUND: f32 = 30.0;
const BUNDLES_ROUND: f32 = 160.0;
const TENDON_FIBRES_ROUND: f32 = 220.0;
// Along the muscle: a fascicle's shade drifts over ~6 mm [M], its course weaves sideways by a
// third of its width over ~11 mm, twice round the section (integer, seamless).
const FASCICLE_SHADE_MM: f32 = 6.0;
const WEAVE_MM: f32 = 11.0;
const WEAVE_FASCICLES: f32 = 0.35;
const WEAVE_ROUND: f32 = 2.0;
// Fascicle widths vary: their boundaries drift by up to this many fascicles, a noise 12 cells round.
const WIDTH_JITTER: f32 = 0.7;
const JITTER_ROUND: f32 = 12.0;
// Relief heights, mm: grooves of the perimysium, bundle striation, tendon fibres.
const FASCICLE_RELIEF_MM: f32 = 0.015;
const BUNDLE_RELIEF_MM: f32 = 0.004;
const TENDON_RELIEF_MM: f32 = 0.002;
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
const RIDGE_DEPTH = vec2<f32>(0.35, 1.4);
const RIDGE_SKEW: f32 = 0.7;
const STRIA_COUNT_SPREAD: f32 = 0.35;
const BUNDLE_STRENGTH_MIN: f32 = 0.3;
// The wet sheath's one lobe (lobe rad, F0, film, anisotropy): water's F0 [S: ((1.337 - 1) / 2.337)²
// = 0.021]; the tissue's own inner reflection, F0 ~0.0007 under water, is dropped [D]. Belly dull
// and broad [M]; tendon a satin collagen sheen across its fibres [M].
const BELLY_SURFACE = vec4<f32>(0.35, 0.021, 0.0, 0.1);
const TENDON_SURFACE = vec4<f32>(0.2, 0.03, 0.0, 0.5);
// Pools of fluid: a sharp isotropic lobe where the sheath's wetness (noise in cells round the
// section and mm along, longer along: fluid runs down the grooves) passes a high threshold, so a
// few small patches [M]. The film keeps a share of the relief: it rides the fascicles and fills
// finer bundles; a pool fills all [M].
const POOL_LOBE: f32 = 0.05;
const POOL_ROUND: f32 = 20.0;
const POOL_MM: f32 = 2.5;
const POOL_WETNESS = vec2<f32>(0.6, 0.72);
const FILM_RELIEF_SHARE: f32 = 0.5;
// Fascia veil over the belly: mix(albedo, veil, 1 - exp(-depth / cos view)) [S: research's
// thin-layer form, depth ~0.2 M], its depth patchy in cells of VEIL_MM in model space (noise
// 0.35 to 0.85 spans thin to thick; the fibre frame's grid would ring the muscle in bands), so the
// belly runs from pale salmon to deep red [M: colour matched to the surgery photos].
const VEIL_ALBEDO = vec3<f32>(0.72, 0.36, 0.40);
const VEIL_MM: f32 = 3.0;
const VEIL_DEPTH = vec2<f32>(0.02, 0.35);
const VEIL_COS_FLOOR: f32 = 0.1;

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
  let jitter = WIDTH_JITTER * (valueNoise(vec2<f32>(turns * JITTER_ROUND, alongMm / WEAVE_MM), JITTER_ROUND) - 0.5);
  let fascicleAt = turns * FASCICLES_ROUND + weave + jitter;
  let fascicle = floor(fascicleAt);
  // The fascicle's own index wraps round the section, so its hashes meet across the seam.
  let fascicleId = fascicle - FASCICLES_ROUND * floor(fascicle / FASCICLES_ROUND);
  let lean = hash21Hq(vec2<f32>(fascicleId, 1.0));
  let across = pow(max(fascicleAt - fascicle, 1e-4), exp2(RIDGE_SKEW * (2.0 * lean - 1.0)));
  let ridge = sin(0.5 * TAU * across);
  let depth = mix(RIDGE_DEPTH.x, RIDGE_DEPTH.y,
    valueNoise(vec2<f32>(fascicle * 13.0 + 7.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0));
  let shade = valueNoise(vec2<f32>(fascicle * 13.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0);
  // Striae counted across each fascicle, so their pitch follows its width; the ridge takes them to
  // zero at its edges, where the next fascicle's count and phase take over.
  let striaCount = 1.0 + STRIA_COUNT_SPREAD * (2.0 * hash21Hq(vec2<f32>(fascicleId, 2.0)) - 1.0);
  let bundles = ridge * sin(TAU * (across * striaCount * BUNDLES_ROUND / FASCICLES_ROUND + lean
    + 0.8 * valueNoise(vec2<f32>(turns * 40.0, alongMm / 2.0), 40.0)));
  let fibres = ridge * sin(TAU * (across * striaCount * TENDON_FIBRES_ROUND / FASCICLES_ROUND + lean
    + 0.6 * valueNoise(vec2<f32>(turns * 30.0, alongMm / 1.5), 30.0)));
  // Striation comes and goes in patches and by fascicle, so no stretch of muscle reads as combed.
  let patchy = valueNoise(vec2<f32>(turns * JITTER_ROUND, alongMm / FASCICLE_SHADE_MM + 4.0), JITTER_ROUND)
    * mix(BUNDLE_STRENGTH_MIN, 1.0, hash21Hq(vec2<f32>(fascicleId, 3.0)));
  let bellyHeight = FASCICLE_RELIEF_MM * depth * ridge * fascicleFade + BUNDLE_RELIEF_MM * bundles * patchy * bundleFade;
  let tendonHeight = TENDON_RELIEF_MM * fibres * patchy * tendonFade + 0.3 * FASCICLE_RELIEF_MM * depth * ridge * fascicleFade;
  let fibre = surfaceGradientDir(normal, pointDx, pointDy, dpdxFine(alongMm), dpdyFine(alongMm), normal);
  let melt = in.fibre.w;
  let shareNoise = SHARE_NOISE_SPAN * (valueNoise3(point / SHARE_NOISE_MM) - 0.5) * 4.0 * melt * (1.0 - melt);
  let scleraShare = clamp(melt + shareNoise, 0.0, 1.0);
  let scleraTexel = textureSample(scleraMap, scleraSampler, scleraMapUv(point));
  let muscleHeight = mix(bellyHeight, tendonHeight, tendon);
  let relief = tissueRelief(point, normal, mix(muscleHeight, scleraReliefMm(scleraTexel), scleraShare));
  let spread = length(fwidth(relief));

  let groove = (1.0 - ridge) * (1.0 - ridge) * depth * fascicleFade;
  let bellyAlbedo = mix(BELLY_ALBEDO * (1.0 + FASCICLE_SHADE_SPREAD * (2.0 * shade - 1.0) * fascicleFade
    + 0.06 * bundles * bundleFade), PERIMYSIUM_ALBEDO, 0.25 * groove);
  let veilDepth = mix(VEIL_DEPTH.x, VEIL_DEPTH.y, smoothstep(0.35, 0.85, valueNoise3(point / VEIL_MM)));
  let veil = 1.0 - exp(-veilDepth / max(dot(-view, normal), VEIL_COS_FLOOR));
  let tendonAlbedo = TENDON_ALBEDO * (1.0 - 0.05 * (0.5 + 0.5 * fibres) * tendonFade - 0.04 * shade * fascicleFade);
  let albedo = mix(mix(bellyAlbedo, VEIL_ALBEDO, veil), tendonAlbedo, tendon);
  // Two octaves, so a pool's edge is not the cell grid's.
  let wetness = mix(valueNoise(vec2<f32>(turns * POOL_ROUND, alongMm / POOL_MM), POOL_ROUND),
    valueNoise(vec2<f32>(turns * 2.0 * POOL_ROUND, 2.0 * alongMm / POOL_MM + 9.0), 2.0 * POOL_ROUND), 0.35);
  let pool = smoothstep(POOL_WETNESS.x, POOL_WETNESS.y, wetness);
  let filmShare = FILM_RELIEF_SHARE * (1.0 - pool);
  let filmNormal = normalize(mix(normal, relief, filmShare));
  let surface = mix(BELLY_SURFACE, TENDON_SURFACE, tendon);
  let tissue = Tissue(albedo, mix(surface.x, POOL_LOBE, pool), surface.y, surface.z, surface.w * (1.0 - pool), fibre);
  let diffusionMm = mix(BELLY_DIFFUSION_MM, SCLERA_DIFFUSION_MM, tendon);
  let irradiance = scatteredIrradiance(point, normal, relief, diffusionMm / SECTION_CURVATURE_MM,
    GROOVE_WIDTH_MM / (GROOVE_WIDTH_MM + diffusionMm));
  // A rough sheen's rim stays dim (`schlickTo`); the lobe is GGX alpha, its root the roughness.
  let rimCap = max(1.0 - sqrt(tissue.roughness), tissue.f0);
  let radiance = shadeTissueLit(point, normal, filmNormal, view, tissue, spread * filmShare, false, irradiance, rimCap);
  let onGlobe = scleraRadiance(point, normal, relief, view, scleraTexel, footprintMm, spread);
  return vec4<f32>(mix(radiance, onGlobe, scleraShare), 1.0);
}
