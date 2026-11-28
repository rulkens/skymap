// eye/lensFragment.wesl — the crystalline lens, clear: drawn last, blended (premultiplied), back
// faces then front faces (`createLensDraw`), so what lies behind shows through. Each face adds its
// mirror-smooth reflection by Fresnel and half the body's faint yellow scattering, whose opacity
// grows with the view's chord through an ellipsoid fitted to the mesh. No refraction: what shows
// through is not displaced or magnified.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::tissue::schlick;
import package::lib::math::PI;

// Set per pipeline (`createLensDraw`): the mesh's bounds as an ellipsoid round the optical axis, mm.
override LENS_CENTRE_Z: f32 = -6.1;
override LENS_RADIUS: f32 = 4.5;
override LENS_HALF_THICKNESS: f32 = 1.85;

// A dissected lens in air, n ~1.40 [S: Gullstrand cortex 1.386, nucleus 1.406]: F0 ~0.028. In situ,
// against aqueous and vitreous (1.336), it would be ~0.0005: the bench shows it cut open.
const LENS_F0: f32 = 0.028;
const LENS_ROUGHNESS: f32 = 0.01;
const ROUGHNESS_PER_SPREAD: f32 = 0.7;
// Scattering per mm of chord, chosen so the 3.7 mm axial chord keeps ~80% clear [M: a young adult
// lens transmits most visible light]; its colour a pale straw [M], bluer light lost more.
const SCATTER_PER_MM: f32 = 0.06;
const SCATTER_ALBEDO = vec3<f32>(0.80, 0.70, 0.42);

// The view ray's chord through the ellipsoid, mm (0 on a miss).
fn lensChordMm(origin: vec3<f32>, dir: vec3<f32>) -> f32 {
  let scale = vec3<f32>(LENS_RADIUS, LENS_RADIUS, LENS_HALF_THICKNESS);
  let start = (origin - vec3<f32>(0.0, 0.0, LENS_CENTRE_Z)) / scale;
  let step = dir / scale;
  let stepSq = dot(step, step);
  let closest = start - step * (dot(start, step) / stepSq);
  return 2.0 * sqrt(max(1.0 - dot(closest, closest), 0.0) / stepSq);
}

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let point = in.positionMm;
  let view = normalize(point - eye.cameraPosMm);
  let outward = cutBevel(point, normalize(in.normal));
  let normal = select(outward, -outward, dot(outward, view) > 0.0);
  let reflectance = schlick(LENS_F0, max(dot(-view, normal), 0.0));
  let roughness = LENS_ROUGHNESS + ROUGHNESS_PER_SPREAD * length(fwidth(normal));
  let specular = reflectance * glossyRadiance(point, reflect(view, normal), roughness);
  // Each of the two faces takes half the chord's opacity.
  let opacity = (1.0 - exp(-0.5 * SCATTER_PER_MM * lensChordMm(eye.cameraPosMm, view))) * (1.0 - reflectance);
  let scattered = SCATTER_ALBEDO / PI * diffuseIrradiance(point, normal, vec3<f32>(0.0));
  return vec4<f32>(specular + opacity * scattered, opacity);
}
