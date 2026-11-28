// eye/lensBody.wesl — the crystalline lens as one clear body, shared by its surface
// (lensFragment.wesl) and its cut section (cutFaceFragment.wesl) so the two read as the same glass:
// one reflectance, one faint scattering along a ray through it. The body is an ellipsoid round the
// optical axis; a cut keeps only the span on its kept side.

import package::eye::io::eye;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::tissue::schlick;
import package::lib::math::PI;

// A dissected lens in air, n ~1.40 [S: Gullstrand cortex 1.386, nucleus 1.406]: F0 ~0.028. In situ,
// against aqueous and vitreous (1.336), it would be ~0.0005: the bench shows it cut open.
const LENS_F0: f32 = 0.028;
const LENS_ROUGHNESS: f32 = 0.01;
// Scattering per mm of chord, chosen so the 3.7 mm axial chord keeps ~80% clear [M: a young adult
// lens transmits most visible light]; its colour a pale straw [M], bluer light lost more.
const SCATTER_PER_MM: f32 = 0.06;
const SCATTER_ALBEDO = vec3<f32>(0.80, 0.70, 0.42);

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

// The opacity one of the two faces a ray crosses takes of the body's scattering over `spanMm`.
fn faceOpacity(spanMm: f32) -> f32 {
  return 1.0 - exp(-0.5 * SCATTER_PER_MM * max(spanMm, 0.0));
}

// The far face a ray crosses leaving the lens at `point` along `dir` (outward normal `outward`), as
// the back-face draw shades it: its mirror back into the lens and its half of the scatter over
// `spanMm`, premultiplied. A refracting view draws it where that draw is covered.
fn lensBackFace(point: vec3<f32>, dir: vec3<f32>, outward: vec3<f32>, spanMm: f32) -> vec4<f32> {
  let reflectance = schlick(LENS_F0, max(dot(dir, outward), 0.0));
  let specular = reflectance * glossyRadiance(point, reflect(dir, outward), LENS_ROUGHNESS);
  let opacity = faceOpacity(spanMm) * (1.0 - reflectance);
  let scattered = SCATTER_ALBEDO / PI * diffuseIrradiance(point, -outward, vec3<f32>(0.0));
  return vec4<f32>(specular + opacity * scattered, opacity);
}
