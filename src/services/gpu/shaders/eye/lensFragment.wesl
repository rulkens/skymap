// eye/lensFragment.wesl — the crystalline lens, clear: drawn last, blended (premultiplied), back
// faces then front faces (`createLensDraw`), so what lies behind shows through. Each face adds its
// mirror-smooth reflection by Fresnel and half the body's faint yellow scattering (lensBody.wesl),
// whose opacity grows with the view's chord through an ellipsoid fitted to the mesh, cut to the
// kept side: where the cut is the ray's way in, the section (cutFaceFragment.wesl) takes the other
// half. No refraction: what shows through is not displaced or magnified.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::lensBody::LENS_F0;
import package::eye::lensBody::LENS_ROUGHNESS;
import package::eye::lensBody::SCATTER_ALBEDO;
import package::eye::lensBody::ellipsoidSpan;
import package::eye::lensBody::faceOpacity;
import package::eye::lensBody::keptSpan;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::eye::tissue::schlick;
import package::lib::math::PI;

// Set per pipeline (`createLensDraw`): the mesh's bounds as an ellipsoid round the optical axis, mm.
override LENS_CENTRE_Z: f32 = -6.1;
override LENS_RADIUS: f32 = 4.5;
override LENS_HALF_THICKNESS: f32 = 1.85;

const ROUGHNESS_PER_SPREAD: f32 = 0.7;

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
  let body = ellipsoidSpan(eye.cameraPosMm, view, vec3<f32>(0.0, 0.0, LENS_CENTRE_Z),
    vec3<f32>(LENS_RADIUS, LENS_RADIUS, LENS_HALF_THICKNESS));
  let kept = keptSpan(eye.cameraPosMm, view, body);
  let opacity = faceOpacity(kept.y - kept.x) * (1.0 - reflectance);
  let scattered = SCATTER_ALBEDO / PI * diffuseIrradiance(point, normal, vec3<f32>(0.0));
  return vec4<f32>(specular + opacity * scattered, opacity);
}
