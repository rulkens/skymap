// eye/sclera.wesl — the white of the eye as both fragments shade it. Its map (grown by
// packages/eye-bench/scripts/growScleraVessels.py) holds albedo in rgb, the vessels baked in by
// depth, and in alpha the bulge of the superficial ones. The map is a disc round the optical
// axis, radius = polar angle about the globe centre / 2 pi: no seam, the front gets the texels,
// the back pole (never seen) the pinch. Not the mesh UVs: they pinch at the limbus. The tear
// film's sway and patchiness are analytic, functions of position alone.

import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::glossyRadiance;
import package::eye::light::scleraDiffuse;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::lib::math::PI;
import package::lib::math::TAU;

@group(0) @binding(3) var scleraMap: texture_2d<f32>;
@group(0) @binding(4) var scleraSampler: sampler;

// Alpha decodes to the vessels' bulge as alpha * RANGE; mirrored from the generator (parity
// test). The film's own unevenness is analytic: 8 bits over that range would leave a slope grain
// (0.12 um steps a texel apart) as large as the film's.
const SCLERA_RELIEF_RANGE_MM: f32 = 0.03;
// The film's blur in radians where it lies smooth and where drier, duller.
const FILM_SHARP: f32 = 0.018;
const FILM_SOFT: f32 = 0.05;
// How far the normal's spread over a pixel widens that blur (specular anti-aliasing).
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

fn scleraMapUv(point: vec3<f32>) -> vec2<f32> {
  let fromCentre = point - EYE_CENTRE_MM;
  let across = length(fromCentre.xy);
  let alpha = atan2(across, fromCentre.z);
  return vec2<f32>(0.5) + (0.5 / PI) * alpha * fromCentre.xy / max(across, MAP_AXIS_GUARD_MM);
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
// the windows' reflection into streaks.
fn scleraSheen(point: vec3<f32>, normal: vec3<f32>, view: vec3<f32>, roughness: f32) -> vec3<f32> {
  let reflectance = fresnelDielectric(max(dot(-view, normal), 0.0), TEAR_INDEX);
  return reflectance * glossyRadiance(point, reflect(view, normal), roughness);
}

// Diffuse over the map's albedo plus the film's sheen. `relief` is the normal with the vessels'
// relief (the plain `normal` where the caller has none); `spread` is its change over a pixel.
// Both, and `footprintMm`, come from derivatives the caller takes in uniform flow.
fn scleraRadiance(
  point: vec3<f32>, normal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, texel: vec4<f32>,
  footprintMm: f32, spread: f32,
) -> vec3<f32> {
  let film = tearFilm(point, relief, footprintMm);
  let widened = spread * ROUGHNESS_PER_SPREAD;
  let roughness = sqrt(film.blur * film.blur + widened * widened);
  return scleraDiffuse(point, normal, relief, texel.rgb) + scleraSheen(point, film.normal, view, roughness);
}
