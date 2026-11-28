// eye/vertexCiliary.wesl — vertex.wesl plus the ciliary processes' coordinates per vertex
// (`ciliaryProcessCoords`: height above the floor, mm behind the iris root, then 0).

import package::eye::io::eye;
import package::eye::io::EyeCiliaryVertexOut;

@vertex
fn vs(
  @location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) process: vec3<f32>,
) -> EyeCiliaryVertexOut {
  var out: EyeCiliaryVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  out.process = process.xy;
  return out;
}
