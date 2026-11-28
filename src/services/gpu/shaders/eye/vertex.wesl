// eye/vertex.wesl — one vertex stage for every eye mesh: the model is authored in the eye frame,
// so position and normal pass through untouched and only the projection is applied.

import package::eye::io::eye;
import package::eye::io::EyeVertexOut;

@vertex
fn vs(@location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>) -> EyeVertexOut {
  var out: EyeVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  return out;
}
