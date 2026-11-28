// eye/plainSurfaceFragment.wesl — the inner parts a cut opens to view (ciliary body, iris mesh,
// lens) as flat diffuse albedo under the eye's light, one pipeline per look (`EYE_PLAIN_LOOKS`).
// Two-sided: the pipeline culls nothing and the normal turns to face the camera, so an open shell
// is its own colour from either side. Placeholder looks; the retina has its own (retinaFragment).

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::eye;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::eye::light::glossyRadiance;
import package::lib::math::PI;

// Set per pipeline (`plainSurfaceDraw`): linear albedo, and the sheen's weight (0 folds it away).
override ALBEDO_R: f32 = 0.5;
override ALBEDO_G: f32 = 0.5;
override ALBEDO_B: f32 = 0.5;
override GLOSS: f32 = 0.0;

// The sheen's blur, radians: a soft highlight, not a mirror image.
const SHEEN_ROUGHNESS: f32 = 0.15;

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let view = normalize(in.positionMm - eye.cameraPosMm);
  let outward = normalize(in.normal);
  let normal = cutBevel(in.positionMm, select(outward, -outward, dot(outward, view) > 0.0));
  let albedo = vec3<f32>(ALBEDO_R, ALBEDO_G, ALBEDO_B);
  var radiance = albedo / PI * diffuseIrradiance(in.positionMm, normal, vec3<f32>(0.0));
  if (GLOSS > 0.0) {
    radiance += GLOSS * glossyRadiance(in.positionMm, reflect(view, normal), SHEEN_ROUGHNESS);
  }
  return vec4<f32>(radiance, 1.0);
}
