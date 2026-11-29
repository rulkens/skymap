// eyeBench/cell/vertex.wesl — a baked cell's vertex stage: clip space straight from its own µm, and
// the position and normal the eye's light and cut read in the frame they are lit in (io.wesl).

import package::eye::io::EyeVertexOut;
import package::eyeBench::cell::io::placement;

@vertex
fn vs(@location(0) positionCell: vec3<f32>, @location(1) normal: vec3<f32>) -> EyeVertexOut {
  var out: EyeVertexOut;
  out.clip = placement.clipFromCell * vec4<f32>(positionCell, 1.0);
  out.positionMm = (placement.eyeFromCell * vec4<f32>(positionCell, 1.0)).xyz;
  out.normal = placement.normalFromCell * normal;
  return out;
}
