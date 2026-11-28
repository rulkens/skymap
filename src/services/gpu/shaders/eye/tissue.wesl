// eye/tissue.wesl — wet soft tissue under the eye's light (muscle, tendon, nerve sheath, ciliary
// body): Lambert over the albedo plus a dielectric lobe from the same glossy environment and windows
// the sclera reflects, bent along the fibres where the tissue has a grain, plus an optional thin
// wet film on the smooth surface. No texture reads of its own; each lobe is one environment read.
// Also the procedural helpers the tissue fragments build their relief from.

import package::eye::io::eye;
import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::GLOBE_RADIUS_MM;
import package::eye::light::diffuseIrradiance;
import package::eye::light::headlampIrradiance;
import package::eye::light::occludedGlossyRadiance;
import package::eye::light::occludedIrradiance;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::eye::sclera::scleraReliefNormal;
import package::lib::math::PI;
import package::lib::util::hash21Hq;
import package::lib::util::integerHash3;

struct Tissue {
  albedo: vec3<f32>,
  // The tissue's own lobe blur, radians (glossyRadiance's roughness).
  roughness: f32,
  // Head-on reflectance of the tissue surface.
  f0: f32,
  // Weight of the wet film's sharp reflection on the smooth surface, 0 for dry tissue.
  film: f32,
  // How far the lobe stretches across the fibres (0 isotropic, 1 a hair-like band).
  anisotropy: f32,
  // Unit tangent along the fibres (any unit vector when anisotropy is 0).
  fibre: vec3<f32>,
};

// The film's blur, radians: tear-film smooth, a little duller than the sclera's sharpest.
const FILM_ROUGHNESS: f32 = 0.03;
// How far a normal's spread over a pixel widens a lobe (the sclera's specular anti-aliasing).
const ROUGHNESS_PER_SPREAD: f32 = 0.7;
// A detail term fades out once one of its cycles spans fewer pixels than this, before it aliases.
const PIXELS_PER_CYCLE: f32 = 4.0;
// A reflection leaving through the cut opens over this distance past the plane, mm [M]: unaliased.
const OPENING_SOFT_MM: f32 = 1.0;

// Schlick's approximation; the tissue lobes are too blurred for the full dielectric form to show.
fn schlick(headOn: f32, cosine: f32) -> f32 {
  return schlickTo(headOn, 1.0, cosine);
}

// Schlick rising to `grazing` rather than 1: a rough lobe's masking keeps its rim dim
// (Fdez-Agüera 2019, grazing = max(1 - perceptual roughness, F0)).
fn schlickTo(headOn: f32, grazing: f32, cosine: f32) -> f32 {
  let past = 1.0 - clamp(cosine, 0.0, 1.0);
  let past2 = past * past;
  return headOn + (grazing - headOn) * past2 * past2 * past;
}

// 1 while a detail of `pitchMm` spans many pixels of `footprintMm`, 0 before it can alias.
fn detailFade(pitchMm: f32, footprintMm: f32) -> f32 {
  return clamp(pitchMm / (footprintMm * PIXELS_PER_CYCLE) - 1.0, 0.0, 1.0);
}

fn wrapCell(cell: vec2<f32>, periodX: f32) -> vec2<f32> {
  return vec2<f32>(cell.x - periodX * floor(cell.x / periodX), cell.y);
}

// Smooth 2D value noise in [0, 1], one hash per cell corner, repeating every `periodX` cells in x
// (an integer: a coordinate round a closed section must meet itself without a seam).
fn valueNoise(point: vec2<f32>, periodX: f32) -> f32 {
  let cell = floor(point);
  let local = point - cell;
  let blend = local * local * (3.0 - 2.0 * local);
  let next = cell + vec2<f32>(1.0, 0.0);
  let bottom = mix(hash21Hq(wrapCell(cell, periodX)), hash21Hq(wrapCell(next, periodX)), blend.x);
  let top = mix(hash21Hq(wrapCell(cell + vec2<f32>(0.0, 1.0), periodX)),
    hash21Hq(wrapCell(next + vec2<f32>(0.0, 1.0), periodX)), blend.x);
  return mix(bottom, top, blend.y);
}

// Trilinear value noise in [0, 1] over model space, one hash per cell corner: it holds wherever a
// cut slices a part, and across parts that meet.
fn valueNoise3(point: vec3<f32>) -> f32 {
  let cell = vec3<i32>(floor(point));
  let local = fract(point);
  let blend = local * local * (3.0 - 2.0 * local);
  let near = mix(
    mix(integerHash3(cell), integerHash3(cell + vec3<i32>(1, 0, 0)), blend.x),
    mix(integerHash3(cell + vec3<i32>(0, 1, 0)), integerHash3(cell + vec3<i32>(1, 1, 0)), blend.x), blend.y);
  let far = mix(
    mix(integerHash3(cell + vec3<i32>(0, 0, 1)), integerHash3(cell + vec3<i32>(1, 0, 1)), blend.x),
    mix(integerHash3(cell + vec3<i32>(0, 1, 1)), integerHash3(cell + vec3<i32>(1, 1, 1)), blend.x), blend.y);
  return mix(near, far, blend.z);
}

// The unit surface direction in which a varying `value` grows (Schüler's cotangent frame), or
// `fallback` where it does not change over the pixel. Derivatives are the caller's.
fn surfaceGradientDir(
  normal: vec3<f32>, pointDx: vec3<f32>, pointDy: vec3<f32>, valueDx: f32, valueDy: f32, fallback: vec3<f32>,
) -> vec3<f32> {
  let gradient = cross(pointDy, normal) * valueDx + cross(normal, pointDx) * valueDy;
  let size = length(gradient);
  return select(fallback, gradient / size, size > 0.0) * sign(dot(pointDx, cross(pointDy, normal)));
}

// The relief normal of a height field `heightMm` the caller built per fragment; derivatives in
// uniform flow, so call it before any branch.
fn tissueRelief(point: vec3<f32>, normal: vec3<f32>, heightMm: f32) -> vec3<f32> {
  return scleraReliefNormal(normal, dpdxFine(point), dpdyFine(point), dpdxFine(heightMm), dpdyFine(heightMm));
}

// `smoothNormal` is the surface without its relief (where the film lies), `relief` with it; both
// facing the camera. `spread` is the relief normal's change over a pixel (fwidth).
fn tissueRadiance(
  point: vec3<f32>, smoothNormal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, tissue: Tissue, spread: f32,
) -> vec3<f32> {
  return shadeTissue(point, smoothNormal, relief, view, tissue, spread, false);
}

// `tissueRadiance` under its baked `occlusion` (light.wesl `ambientOcclusion`).
fn occludedTissueRadiance(
  point: vec3<f32>, smoothNormal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, tissue: Tissue, spread: f32,
  occlusion: f32,
) -> vec3<f32> {
  return shadeTissueLit(point, smoothNormal, relief, view, tissue, spread, false,
    occludedIrradiance(point, relief, vec3<f32>(0.0), occlusion), 1.0, occlusion);
}

// The share of a ray from `point` inside the globe that leaves it through the cut: past the plane
// where it meets the globe's sphere it reaches the room, short of it the eye's own dark wall. With
// no cut the plane is all zero, so nothing leaves (light through the pupil is out of scope).
fn globeOpening(point: vec3<f32>, dir: vec3<f32>) -> f32 {
  let fromCentre = point - EYE_CENTRE_MM;
  let along = dot(fromCentre, dir);
  let reachMm = sqrt(max(along * along - dot(fromCentre, fromCentre) + GLOBE_RADIUS_MM * GLOBE_RADIUS_MM, 0.0)) - along;
  let past = dot(eye.clipPlane.xyz, point + dir * reachMm) - eye.clipPlane.w;
  return smoothstep(0.0, OPENING_SOFT_MM, past);
}

// `tissueRadiance`, or with `insideGlobe` for a part inside the eye (the ciliary body): its
// reflections see the room only through the cut (`globeOpening`), else the dark wall, taken as black;
// a camera inside the eye lights it with its lamp (light.wesl `headlampIrradiance`).
fn shadeTissue(
  point: vec3<f32>, smoothNormal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, tissue: Tissue, spread: f32,
  insideGlobe: bool,
) -> vec3<f32> {
  var irradiance = diffuseIrradiance(point, relief, vec3<f32>(0.0));
  if (insideGlobe) {
    irradiance += headlampIrradiance(point, relief);
  }
  return shadeTissueLit(point, smoothNormal, relief, view, tissue, spread, insideGlobe, irradiance, 1.0, 1.0);
}

// `shadeTissue` under a diffuse `irradiance` the caller chose (a tissue whose light scatters
// under its surface passes `scatteredIrradiance`, light.wesl), its lobe rising to `grazing` at
// the rim (`schlickTo`; 1 is plain Schlick); `occlusion` (1 for none) dims its reflections, the
// irradiance carries its own.
fn shadeTissueLit(
  point: vec3<f32>, smoothNormal: vec3<f32>, relief: vec3<f32>, view: vec3<f32>, tissue: Tissue, spread: f32,
  insideGlobe: bool, irradiance: vec3<f32>, grazing: f32, occlusion: f32,
) -> vec3<f32> {
  let toEye = -view;
  let cosine = max(dot(toEye, relief), 0.0);
  let reflectance = schlickTo(tissue.f0, grazing, cosine);
  let widened = spread * ROUGHNESS_PER_SPREAD;
  let roughness = sqrt(tissue.roughness * tissue.roughness + widened * widened);
  // Filament's bent normal: microfacets turned about the fibre axis spread the lobe across it.
  let across = cross(tissue.fibre, toEye);
  let bent = normalize(mix(relief, cross(across, tissue.fibre), tissue.anisotropy));
  let lobeDir = reflect(view, bent);
  let lobeOpen = select(1.0, globeOpening(point, lobeDir), insideGlobe);
  var radiance = tissue.albedo / PI * irradiance * (1.0 - reflectance)
    + reflectance * lobeOpen * occludedGlossyRadiance(point, lobeDir, roughness * (1.0 + tissue.anisotropy), occlusion);
  if (tissue.film > 0.0) {
    let filmReflectance = fresnelDielectric(max(dot(toEye, smoothNormal), 0.0), TEAR_INDEX);
    let filmRoughness = sqrt(FILM_ROUGHNESS * FILM_ROUGHNESS + widened * widened);
    let filmDir = reflect(view, smoothNormal);
    let filmOpen = select(1.0, globeOpening(point, filmDir), insideGlobe);
    radiance += tissue.film * filmReflectance * filmOpen * occludedGlossyRadiance(point, filmDir, filmRoughness, occlusion);
  }
  return radiance;
}
