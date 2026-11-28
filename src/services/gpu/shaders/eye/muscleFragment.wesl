// eye/muscleFragment.wesl — the extraocular muscles, belly and tendon in one pass: the vertex's
// fibre frame (vertexFibre.wesl) says how far a point lies from the myotendinous junction, so red
// striated belly turns to pearly tendon over a few mm, and its melt (`tendonMelt`, which laid the
// insertion onto the globe) how far it has become sclera: there it shades exactly as
// scleraFragment.wesl does (same map read, relief and film; keep the two in step). One map read.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;
import package::eye::sclera::scleraMap;
import package::eye::sclera::scleraMapUv;
import package::eye::sclera::scleraRadiance;
import package::eye::sclera::scleraReliefMm;
import package::eye::sclera::scleraSampler;
import package::eye::tissue::Tissue;
import package::eye::tissue::detailFade;
import package::eye::tissue::surfaceGradientDir;
import package::eye::tissue::tissueRadiance;
import package::eye::tissue::tissueRelief;
import package::eye::tissue::valueNoise;
import package::eye::tissue::valueNoise3;
import package::lib::math::TAU;

// Linear albedo. Fresh extraocular muscle: deep red-brown, darker than limb muscle [M]; the
// perimysium between fascicles paler [M]; tendon pearly white, a touch warmer than the sclera [M].
const BELLY_ALBEDO = vec3<f32>(0.19, 0.024, 0.017);
const PERIMYSIUM_ALBEDO = vec3<f32>(0.40, 0.17, 0.13);
const TENDON_ALBEDO = vec3<f32>(0.64, 0.60, 0.53);
// A fascicle's shade varies by this share, slowly along it.
const FASCICLE_SHADE_SPREAD: f32 = 0.22;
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
// Fascia-covered belly: a broad wet lobe; tendon glossier and more strongly fibre-banded.
const BELLY_SURFACE = vec4<f32>(0.3, 0.028, 0.3, 0.2);
const TENDON_SURFACE = vec4<f32>(0.10, 0.035, 0.7, 0.4);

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
  let across = fascicleAt - fascicle;
  let ridge = sin(0.5 * TAU * across);
  let shade = valueNoise(vec2<f32>(fascicle * 13.0, alongMm / FASCICLE_SHADE_MM), FASCICLES_ROUND * 13.0);
  let bundles = sin(TAU * (turns * BUNDLES_ROUND + 0.8 * valueNoise(vec2<f32>(turns * 40.0, alongMm / 2.0), 40.0)));
  let fibres = sin(TAU * (turns * TENDON_FIBRES_ROUND + 0.6 * valueNoise(vec2<f32>(turns * 30.0, alongMm / 1.5), 30.0)));
  // Striation comes and goes in patches, so no stretch of muscle reads as combed.
  let patchy = valueNoise(vec2<f32>(turns * JITTER_ROUND, alongMm / FASCICLE_SHADE_MM + 4.0), JITTER_ROUND);
  let bellyHeight = FASCICLE_RELIEF_MM * ridge * fascicleFade + BUNDLE_RELIEF_MM * bundles * patchy * bundleFade;
  let tendonHeight = TENDON_RELIEF_MM * fibres * patchy * tendonFade + 0.3 * FASCICLE_RELIEF_MM * ridge * fascicleFade;
  let fibre = surfaceGradientDir(normal, pointDx, pointDy, dpdxFine(alongMm), dpdyFine(alongMm), normal);
  let melt = in.fibre.w;
  let shareNoise = SHARE_NOISE_SPAN * (valueNoise3(point / SHARE_NOISE_MM) - 0.5) * 4.0 * melt * (1.0 - melt);
  let scleraShare = clamp(melt + shareNoise, 0.0, 1.0);
  let scleraTexel = textureSample(scleraMap, scleraSampler, scleraMapUv(point));
  let muscleHeight = mix(bellyHeight, tendonHeight, tendon);
  let relief = tissueRelief(point, normal, mix(muscleHeight, scleraReliefMm(scleraTexel), scleraShare));
  let spread = length(fwidth(relief));

  let groove = (1.0 - ridge) * (1.0 - ridge) * fascicleFade;
  let bellyAlbedo = mix(BELLY_ALBEDO * (1.0 + FASCICLE_SHADE_SPREAD * (2.0 * shade - 1.0) * fascicleFade
    + 0.06 * bundles * bundleFade), PERIMYSIUM_ALBEDO, 0.25 * groove);
  let tendonAlbedo = TENDON_ALBEDO * (1.0 - 0.05 * (0.5 + 0.5 * fibres) * tendonFade - 0.04 * shade * fascicleFade);
  let surface = mix(BELLY_SURFACE, TENDON_SURFACE, tendon);
  let tissue = Tissue(mix(bellyAlbedo, tendonAlbedo, tendon), surface.x, surface.y, surface.z, surface.w, fibre);
  let radiance = tissueRadiance(point, normal, relief, view, tissue, spread);
  let onGlobe = scleraRadiance(point, normal, relief, view, scleraTexel, footprintMm, spread);
  return vec4<f32>(mix(radiance, onGlobe, scleraShare), 1.0);
}
