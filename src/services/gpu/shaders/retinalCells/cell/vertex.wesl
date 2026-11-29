// retinalCells/cell/vertex.wesl — a baked cell's vertex stage: clip space straight from its own µm, the
// position and normal the eye's light and cut read in the frame they are lit in (io.wesl), the µm
// point for the surface patterns, and the part colour under the vertex's tone (tone.wesl).

import package::retinalCells::cell::io::CellVertexOut;
import package::retinalCells::cell::io::partColour;
import package::retinalCells::cell::io::placement;
import package::retinalCells::cell::tone::tonedAlbedo;

@vertex
fn vs(
  @location(0) positionCell: vec3<f32>, @location(1) normal: vec3<f32>, @location(2) tone: vec4<f32>,
) -> CellVertexOut {
  var out: CellVertexOut;
  out.clip = placement.clipFromCell * vec4<f32>(positionCell, 1.0);
  out.positionMm = (placement.eyeFromCell * vec4<f32>(positionCell, 1.0)).xyz;
  out.normal = placement.normalFromCell * normal;
  out.positionCell = positionCell;
  out.albedo = tonedAlbedo(partColour.rgb, tone);
  return out;
}
