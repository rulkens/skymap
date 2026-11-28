// eye/vertexFibre.wesl — vertex.wesl plus a third buffer, the fibre frame per vertex (mm along the
// part from its insertion, signed mm from the belly–tendon junction, turns round the section).

import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;

@vertex
fn vs(
  @location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) fibre: vec3<f32>,
) -> EyeFibreVertexOut {
  var out: EyeFibreVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  out.fibre = fibre;
  return out;
}
