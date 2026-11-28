// eye/muscleFragment.wesl — the extraocular muscles as flat diffuse albedo under the sclera's
// light: red bellies, pale tendons, trochlea and annulus. A placeholder look (muscles are paused).

import package::eye::clip::cutAway;
import package::eye::io::EyeVertexOut;
import package::eye::light::diffuseIrradiance;
import package::lib::math::PI;

// Set per pipeline (`createMusclesDraw`): the belly primitives, or the connective tissue.
override MUSCLE_BELLY: bool = true;

// Linear albedo.
const BELLY_ALBEDO = vec3<f32>(0.32, 0.06, 0.05);
const CONNECTIVE_ALBEDO = vec3<f32>(0.72, 0.68, 0.60);

@fragment
fn fs(in: EyeVertexOut) -> @location(0) vec4<f32> {
  if (cutAway(in.positionMm)) {
    discard;
  }
  let albedo = select(CONNECTIVE_ALBEDO, BELLY_ALBEDO, MUSCLE_BELLY);
  let irradiance = diffuseIrradiance(in.positionMm, normalize(in.normal), vec3<f32>(0.0));
  return vec4<f32>(albedo / PI * irradiance, 1.0);
}
