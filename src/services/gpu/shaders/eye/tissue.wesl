// eye/tissue.wesl — wet soft tissue under the eye's light (muscle, tendon, nerve sheath, ciliary
// body): Lambert over the albedo plus a dielectric lobe from the same glossy environment and windows
// the sclera reflects, bent along the fibres where the tissue has a grain, plus an optional thin
// wet film on the smooth surface. No texture reads of its own; each lobe is one environment read.
// Also the procedural helpers the tissue fragments build their relief from.

import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::optics::TEAR_INDEX;
import package::eye::optics::fresnelDielectric;
import package::eye::sclera::scleraReliefNormal;
import package::lib::math::PI;
import package::lib::util::hash21Hq;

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

// Schlick's approximation; the tissue lobes are too blurred for the full dielectric form to show.
fn schlick(headOn: f32, cosine: f32) -> f32 {
  let grazing = 1.0 - clamp(cosine, 0.0, 1.0);
  let grazing2 = grazing * grazing;
  return headOn + (1.0 - headOn) * grazing2 * grazing2 * grazing;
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
  let toEye = -view;
  let cosine = max(dot(toEye, relief), 0.0);
  let reflectance = schlick(tissue.f0, cosine);
  let widened = spread * ROUGHNESS_PER_SPREAD;
  let roughness = sqrt(tissue.roughness * tissue.roughness + widened * widened);
  // Filament's bent normal: microfacets turned about the fibre axis spread the lobe across it.
  let across = cross(tissue.fibre, toEye);
  let bent = normalize(mix(relief, cross(across, tissue.fibre), tissue.anisotropy));
  var radiance = tissue.albedo / PI * diffuseIrradiance(point, relief, vec3<f32>(0.0)) * (1.0 - reflectance)
    + reflectance * glossyRadiance(point, reflect(view, bent), roughness * (1.0 + tissue.anisotropy));
  if (tissue.film > 0.0) {
    let filmReflectance = fresnelDielectric(max(dot(toEye, smoothNormal), 0.0), TEAR_INDEX);
    let filmRoughness = sqrt(FILM_ROUGHNESS * FILM_ROUGHNESS + widened * widened);
    radiance += tissue.film * filmReflectance * glossyRadiance(point, reflect(view, smoothNormal), filmRoughness);
  }
  return radiance;
}
