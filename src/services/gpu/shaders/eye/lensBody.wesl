// eye/lensBody.wesl — the crystalline lens as one clear body, shared by its surface
// (lensFragment.wesl) and its cut section (cutFaceFragment.wesl) so the two read as the same glass:
// one reflectance, one faint scattering and one yellow absorption along a ray through it. The body
// is an ellipsoid round the optical axis; a cut keeps only the span on its kept side.

import package::eye::io::eye;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::tissue::schlick;
import package::lib::math::PI;

// A dissected lens in air, n ~1.40 [S: Gullstrand cortex 1.386, nucleus 1.406]: F0 ~0.028, the
// bench's cut eye. Uncut it is in situ, against aqueous and vitreous (1.336): ~0.0005.
const LENS_F0: f32 = 0.028;
const LENS_F0_IN_SITU: f32 = 0.0005;
const LENS_ROUGHNESS: f32 = 0.01;
// Scattering per mm of chord: the 3.7 mm axial chord keeps ~95% unscattered [M: a young lens
// scatters a few percent]; its colour a pale straw [M].
const SCATTER_PER_MM: f32 = 0.015;
const SCATTER_ALBEDO = vec3<f32>(0.80, 0.70, 0.42);
// The young lens's yellow pigment, per mm of path, R G B: the axial chord passes 99 / 98 / 90% [M].
// Mirrored in eye_reference.py (parity test).
const LENS_ABSORPTION_PER_MM = vec3<f32>(0.002, 0.006, 0.03);

// The span (near, far) of `origin + t dir` inside an ellipsoid; near > far on a miss.
fn ellipsoidSpan(origin: vec3<f32>, dir: vec3<f32>, centre: vec3<f32>, radii: vec3<f32>) -> vec2<f32> {
  let start = (origin - centre) / radii;
  let step = dir / radii;
  let stepSq = dot(step, step);
  let middle = -dot(start, step) / stepSq;
  let closest = start + step * middle;
  let inside = 1.0 - dot(closest, closest);
  let half = sqrt(max(inside, 0.0) / stepSq);
  return select(vec2<f32>(1.0, 0.0), vec2<f32>(middle - half, middle + half), inside > 0.0);
}

// The part of a span on the cut's kept side (clip.wesl's plane); all of it with no cut.
fn keptSpan(origin: vec3<f32>, dir: vec3<f32>, span: vec2<f32>) -> vec2<f32> {
  let height = dot(eye.clipPlane.xyz, origin) - eye.clipPlane.w;
  let rate = dot(eye.clipPlane.xyz, dir);
  if (abs(rate) < 1e-6) {
    return select(span, vec2<f32>(1.0, 0.0), height > 0.0);
  }
  let crossing = -height / rate;
  return select(vec2<f32>(span.x, min(span.y, crossing)), vec2<f32>(max(span.x, crossing), span.y), rate < 0.0);
}

// Uncut, the lens sits in the closed globe whatever the camera does, so its look never steps as the
// camera passes in; a cut shows it dissected. Uniform per draw.
fn lensInSitu() -> bool {
  return dot(eye.clipPlane.xyz, eye.clipPlane.xyz) == 0.0;
}

fn lensF0() -> f32 {
  return select(LENS_F0, LENS_F0_IN_SITU, lensInSitu());
}

// What a face mirrors along `dir`: the room under a cut; in situ the eye's dark inside (the room
// only through the pupil, out of scope as in tissue.wesl `globeOpening`).
fn lensMirror(point: vec3<f32>, dir: vec3<f32>, roughness: f32) -> vec3<f32> {
  if (lensInSitu()) {
    return vec3<f32>(0.0);
  }
  return glossyRadiance(point, dir, roughness);
}

// The light the body's scattering sends to the camera from `point` (unit `normal`), per unit
// opacity: under a cut the room's. In situ none: the room's is out of scope as above, and the
// inside lamp's, mostly forward-scattered [M], lit the lens at up to 4x the fundus's irradiance
// (light.wesl HEADLAMP_MAX_GAIN) and washed the dark-green fundus out by a third.
fn lensScattered(point: vec3<f32>, normal: vec3<f32>) -> vec3<f32> {
  if (lensInSitu()) {
    return vec3<f32>(0.0);
  }
  return SCATTER_ALBEDO / PI * diffuseIrradiance(point, normal, vec3<f32>(0.0));
}

// The opacity one of the two faces a ray crosses takes of the body's scattering over `spanMm`.
fn faceOpacity(spanMm: f32) -> f32 {
  return 1.0 - exp(-0.5 * SCATTER_PER_MM * max(spanMm, 0.0));
}

// What the pigment lets through over `spanMm` of path.
fn lensTransmission(spanMm: f32) -> vec3<f32> {
  return exp(-LENS_ABSORPTION_PER_MM * max(spanMm, 0.0));
}

// The far face a ray crosses leaving the lens at `point` along `dir` (outward normal `outward`), as
// the back-face draw shades it: its mirror back into the lens and its half of the scatter over
// `spanMm`, premultiplied. A refracting view draws it where that draw is covered.
fn lensBackFace(point: vec3<f32>, dir: vec3<f32>, outward: vec3<f32>, spanMm: f32) -> vec4<f32> {
  let reflectance = schlick(lensF0(), max(dot(dir, outward), 0.0));
  let specular = reflectance * lensMirror(point, reflect(dir, outward), LENS_ROUGHNESS);
  let opacity = faceOpacity(spanMm) * (1.0 - reflectance);
  return vec4<f32>(specular + opacity * lensScattered(point, -outward), opacity);
}
