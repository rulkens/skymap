// eye/vertexFibre.wesl — vertex.wesl plus four buffers: the fibre frame per vertex (mm along the
// part from its insertion, signed mm from the belly–tendon junction, turns round the section) and
// its melt into the sclera (`tendonMelt`, which already moved the vertex), packed into one varying,
// the baked occlusion (as vertexOccluded.wesl) and the mm to the far end (`muscleFarEndMm`).

import package::eye::io::eye;
import package::eye::io::EyeFibreVertexOut;

@vertex
fn vs(
  @location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) fibre: vec3<f32>,
  @location(3) melt: f32, @location(4) occlusion: vec2<f32>, @location(5) farEndMm: f32,
) -> EyeFibreVertexOut {
  var out: EyeFibreVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  out.fibre = vec4<f32>(fibre, melt);
  out.occlusion = occlusion;
  out.farEndMm = farEndMm;
  return out;
}
