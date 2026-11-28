// eye/innerWallFragment.wesl — the back faces a cut opens to view, drawn only while a cut is active
// (`createEyeRenderer`): a dark matte placeholder for the inner surfaces later sub-layers bring,
// under the same diffuse light, its normal turned to face the inside.

import package::eye::clip::cutAway;
import package::eye::clip::cutBevel;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::lib::math::PI;

// Linear albedo: a dark, warm pigment, like the choroid behind the retina; any darker and the
// bowl's curvature no longer reads under the studio light.
const INNER_WALL_ALBEDO = vec3<f32>(0.15, 0.09, 0.075);

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm, in.clip.xy)) {
    discard;
  }
  let irradiance = diffuseIrradiance(in.positionMm, cutBevel(in.positionMm, -normalize(in.normal)), vec3<f32>(0.0));
  return vec4<f32>(INNER_WALL_ALBEDO / PI * irradiance, 1.0);
}
