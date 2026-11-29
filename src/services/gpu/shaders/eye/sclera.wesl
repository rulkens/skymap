// eye/sclera.wesl — the white of the eye as its fragments shade it. Its map (grown by
// packages/eye-bench/scripts/growScleraVessels.py) holds two layers: rgb, the albedo with the deep
// vessels baked in by depth, and alpha, the superficial ones in the conjunctiva over them, as their
// bulge, which is also their blood. The map is a disc round the optical axis, radius = polar angle
// about the globe centre / 2 pi: no seam, the front gets the texels, the back pole the pinch (the
// bake blurs in mm, so that stays isotropic). Not the mesh UVs: they pinch at the limbus. The tear
// film's sway and patchiness are analytic, functions of position alone.

import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::SCLERA_ABSORPTION;
import package::eye::light::occludedGlossyRadiance;
import package::eye::light::scleraDiffuse;
import package::eye::optics::CORNEA_INDEX;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::lib::math::PI;
import package::lib::math::TAU;

@group(0) @binding(3) var scleraMap: texture_2d<f32>;
@group(0) @binding(4) var scleraSampler: sampler;

// Alpha decodes to the superficial vessels' bulge as alpha * RANGE, and their blood path (a double
// pass, mm) as bulge / RELIEF_PER_BLOOD, filtered by whole blood's absorption (1/mm, R G B); all
// three mirrored from the generator (parity test). The film's own unevenness is analytic: 8 bits
// would leave a slope grain (0.3 um steps a texel apart) as large as the film's.
const SCLERA_RELIEF_RANGE_MM: f32 = 0.08;
const SCLERA_RELIEF_PER_BLOOD: f32 = 0.1;
const SCLERA_VESSEL_ABSORPTION = vec3<f32>(0.77, 19.9, 20.4);
// The conjunctiva over the deep vessels, about 240 um [S: research doc], its superficial vessels
// about 50 um down [M: the bake's 0.02 to 0.1 mm]; its index taken as the corneal stroma's [M].
const MEMBRANE_MM: f32 = 0.24;
const TOP_VESSELS_DEPTH_MM: f32 = 0.05;
const MEMBRANE_INDEX: f32 = CORNEA_INDEX;
// The deep layer slides only from where the bake holds no superficial vessel in rgb (its relief
// fade ends at 37.5 degrees; parity test), fully by 40 [M], so the limbal plexus never doubles and
// meets the cornea's band, which reads the map unshifted.
const PARALLAX_FADE_RAD = vec2<f32>(radians(37.5), radians(40.0));
// Light inside the membrane runs no flatter than the critical angle.
const MEMBRANE_CRITICAL_COS: f32 = sqrt(1.0 - 1.0 / (MEMBRANE_INDEX * MEMBRANE_INDEX));
// Its faint tint, the sclera's absorption taken for its own [M], 1/cm to 1/mm.
const MEMBRANE_ABSORPTION_PER_MM = 0.1 * SCLERA_ABSORPTION;
// The epithelium and tear film level the bulge over ~0.04 mm, 2.2 texels at the front: a mip
// level filters about sigma = 2^lod / 2 texels, so the bulge is read no sharper than lod 2 [M].
const FILM_LEVELLING_LOD: f32 = 2.0;
// The film's blur in radians where it lies smooth and where drier, duller.
const FILM_SHARP: f32 = 0.018;
const FILM_SOFT: f32 = 0.05;
// How far a normal's spread over a pixel widens a blur (specular anti-aliasing), for every lobe
// in the eye.
const ROUGHNESS_PER_SPREAD: f32 = 0.7;
// The film's sine-like sway (Jimenez) as plane waves: xyz = wave vector (rad/mm), w = the tilt
// it gives the normal (rad); 0.84 and 1.7 mm wavelengths, both near vertical, so their crests run
// sideways like the streaks a blink leaves instead of crossing into a grid of blobs. Small
// tilts: the vessels' relief breaks the highlight up further.
const FILM_WAVE_COUNT: u32 = 2u;
const FILM_WAVES = array<vec4<f32>, FILM_WAVE_COUNT>(
  vec4<f32>(0.6, 3.6, 0.5, 0.035),
  vec4<f32>(-1.2, 7.4, 0.8, 0.022),
);
// One slow wave, mostly across, warps every phase (xyz rad/mm, w rad): the streaks bend.
const FILM_WARP = vec4<f32>(2.3, 0.9, 0.7, 1.4);
// Where the waves crest together the film lies smooth, in their troughs duller: each wave's
// share of that, and the sum mapped to the blur over this range.
const FILM_PATCH_WEIGHTS = vec2<f32>(0.45, 0.55);
const FILM_PATCH_RANGE = vec2<f32>(-0.5, 0.2);
// A wave fades once its wavelength spans fewer than this many pixels, before it can alias.
const FILM_PIXELS_PER_WAVE: f32 = 6.0;
// Closer to the map's axis than this (mm off it), a point has no direction round it.
const MAP_AXIS_GUARD_MM: f32 = 1e-6;
// A pixel footprint whose screen-to-surface Jacobian is below this (mm²) is degenerate.
const DEGENERATE_FOOTPRINT_MM2: f32 = 1e-14;

// The tear film over a normal: that normal tilted by the waves, and the film's blur (radians).
struct TearFilm {
  normal: vec3<f32>,
  blur: f32,
};

// What the sclera's pixel reads of its map: the texel scleraRadiance shades (deep rgb, superficial
// alpha) and the superficial vessels' levelled bulge (mm).
struct ScleraLayers {
  texel: vec4<f32>,
  reliefMm: f32,
};

fn scleraMapUv(point: vec3<f32>) -> vec2<f32> {
  let fromCentre = point - EYE_CENTRE_MM;
  let across = length(fromCentre.xy);
  let alpha = atan2(across, fromCentre.z);
  return vec2<f32>(0.5) + (0.5 / PI) * alpha * fromCentre.xy / max(across, MAP_AXIS_GUARD_MM);
}

// Where the view ray, refracted into the membrane, reaches the deep vessels, taken from where it
// crosses the superficial ones (the point itself, where alpha is read, as the muscles' melt and the
// cornea's band read it): the deep slide under the top as the view turns. Refraction caps the shift
// at tan(critical) * 0.19 mm, 0.2 mm, so nothing smears at the silhouette; the clamp holds it there
// for a normal turned from the view.
fn scleraDeepPoint(point: vec3<f32>, normal: vec3<f32>, view: vec3<f32>, uv: vec2<f32>) -> vec3<f32> {
  let inside = refract(view, normal, 1.0 / MEMBRANE_INDEX);
  let down = max(-dot(inside, normal), MEMBRANE_CRITICAL_COS);
  let along = inside - normal * dot(inside, normal);
  let fade = smoothstep(PARALLAX_FADE_RAD.x, PARALLAX_FADE_RAD.y, TAU * length(uv - vec2<f32>(0.5)));
  return point + along * (fade * (MEMBRANE_MM - TOP_VESSELS_DEPTH_MM) / down);
}

// Three reads: the superficial vessels sharp at the point, their bulge there levelled by the film,
// and rgb at the deep point. Takes derivatives: call it in uniform control flow.
fn scleraLayers(point: vec3<f32>, normal: vec3<f32>, view: vec3<f32>) -> ScleraLayers {
  let uv = scleraMapUv(point);
  let top = textureSample(scleraMap, scleraSampler, uv);
  let texels = vec2<f32>(textureDimensions(scleraMap));
  let footprint = max(length(dpdx(uv) * texels), length(dpdy(uv) * texels));
  let levelled = textureSampleLevel(scleraMap, scleraSampler, uv, max(log2(max(footprint, 1.0)), FILM_LEVELLING_LOD));
  let deep = textureSample(scleraMap, scleraSampler, scleraMapUv(scleraDeepPoint(point, normal, view, uv)));
  return ScleraLayers(vec4<f32>(deep.rgb, top.a), scleraReliefMm(levelled));
}

// The vessels' relief normal from screen derivatives of the map's height: Mikkelsen's surface
// gradient (2010), the height's screen gradient carried onto the surface through the inverse of
// the screen-to-surface Jacobian. The derivatives are the caller's, taken in uniform flow; a
// degenerate footprint gives no relief.
fn scleraReliefNormal(normal: vec3<f32>, pointDx: vec3<f32>, pointDy: vec3<f32>, heightDx: f32, heightDy: f32) -> vec3<f32> {
  let acrossDy = cross(pointDy, normal);
  let acrossDx = cross(normal, pointDx);
  let det = dot(pointDx, acrossDy);
  let gradient = sign(det) * (heightDx * acrossDy + heightDy * acrossDx);
  return select(normalize(abs(det) * normal - gradient), normal, abs(det) < DEGENERATE_FOOTPRINT_MM2);
}

fn scleraReliefMm(texel: vec4<f32>) -> f32 {
  return texel.a * SCLERA_RELIEF_RANGE_MM;
}

// `footprintMm` is a pixel's size on the surface.
fn tearFilm(point: vec3<f32>, normal: vec3<f32>, footprintMm: f32) -> TearFilm {
  let warpPhase = dot(FILM_WARP.xyz, point);
  let warp = FILM_WARP.w * sin(warpPhase);
  let warpGradient = FILM_WARP.w * cos(warpPhase) * FILM_WARP.xyz;
  var gradient = vec3<f32>(0.0);
  var patches = 0.0;
  for (var waveIndex = 0u; waveIndex < FILM_WAVE_COUNT; waveIndex++) {
    let wave = FILM_WAVES[waveIndex];
    let reach = length(wave.xyz);
    let fade = clamp(TAU / (reach * footprintMm * FILM_PIXELS_PER_WAVE) - 1.0, 0.0, 1.0);
    let crest = cos(dot(wave.xyz, point) + warp);
    gradient += (wave.w * fade / reach) * crest * (wave.xyz + warpGradient);
    patches += FILM_PATCH_WEIGHTS[waveIndex] * crest;
  }
  let tilted = normalize(normal - (gradient - normal * dot(gradient, normal)));
  return TearFilm(tilted, mix(FILM_SOFT, FILM_SHARP, smoothstep(FILM_PATCH_RANGE.x, FILM_PATCH_RANGE.y, patches)));
}

// The film's reflection, `roughness` radians of blur; its normal carries the relief that breaks
// the windows' reflection into streaks. `occlusion` as light.wesl `ambientOcclusion` gives it.
fn scleraSheen(point: vec3<f32>, normal: vec3<f32>, view: vec3<f32>, roughness: f32, occlusion: f32) -> vec3<f32> {
  let reflectance = fresnelDielectric(max(dot(-view, normal), 0.0), TEAR_INDEX);
  return reflectance * occludedGlossyRadiance(point, reflect(view, normal), roughness, occlusion);
}

// The albedo under the film: the deep layer filtered by the superficial vessels' blood, both seen
// through the membrane, whose tint grows with the path's slant (none at normal incidence, which
// the bake's white already holds).
fn scleraAlbedo(normal: vec3<f32>, view: vec3<f32>, texel: vec4<f32>) -> vec3<f32> {
  let cosOutside = clamp(dot(-view, normal), 0.0, 1.0);
  let cosInside = sqrt(1.0 - (1.0 - cosOutside * cosOutside) / (MEMBRANE_INDEX * MEMBRANE_INDEX));
  let tint = exp(-MEMBRANE_ABSORPTION_PER_MM * (2.0 * MEMBRANE_MM * (1.0 / cosInside - 1.0)));
  let topBlood = scleraReliefMm(texel) / SCLERA_RELIEF_PER_BLOOD;
  return texel.rgb * exp(-SCLERA_VESSEL_ABSORPTION * topBlood) * tint;
}

// Diffuse over the map's albedo (scleraAlbedo) plus the film's sheen. `relief` is the normal with the vessels'
// relief (the plain `normal` where the caller has none); `spread` is its change over a pixel.
// Both, and `footprintMm`, come from derivatives the caller takes in uniform flow. `occlusion` as
// light.wesl `ambientOcclusion` gives it, 1 for none.
fn scleraRadiance(
  point: vec3<f32>, normal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, texel: vec4<f32>,
  footprintMm: f32, spread: f32, occlusion: f32,
) -> vec3<f32> {
  let film = tearFilm(point, relief, footprintMm);
  let widened = spread * ROUGHNESS_PER_SPREAD;
  let roughness = sqrt(film.blur * film.blur + widened * widened);
  let albedo = scleraAlbedo(normal, view, texel);
  return scleraDiffuse(point, normal, relief, albedo, occlusion)
    + scleraSheen(point, film.normal, view, roughness, occlusion);
}
