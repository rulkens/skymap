// eye/vertexRetinaLayers.wesl — vertex.wesl plus the OCT patch's band codes (third buffer, as
// floats: the eye's pipelines take float32x3 buffers only).

import package::eye::io::eye;
import package::eye::retinaLayers::RetinaLayersVertexOut;

@vertex
fn vs(
  @location(0) positionMm: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) bands: vec3<f32>,
) -> RetinaLayersVertexOut {
  var out: RetinaLayersVertexOut;
  out.clip = eye.viewProj * vec4<f32>(positionMm, 1.0);
  out.positionMm = positionMm;
  out.normal = normal;
  out.bands = vec3<u32>(round(bands));
  return out;
}
