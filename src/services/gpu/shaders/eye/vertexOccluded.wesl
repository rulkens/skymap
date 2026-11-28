// eye/vertexOccluded.wesl — vertex.wesl plus the baked occlusion per vertex (its own buffer, after
// position and normal), passed on for the fragment's ambient light.

import package::eye::io::eye;
import package::eye::io::EyeOccludedVertexOut;

@vertex
fn vs(
  @location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>, @location(4) occlusion: vec2<f32>,
) -> EyeOccludedVertexOut {
  var out: EyeOccludedVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  out.occlusion = occlusion;
  return out;
}
