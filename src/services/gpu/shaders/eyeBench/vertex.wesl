// eyeBench/vertex.wesl — the covering triangle, declared here so the entry keeps its name.

import package::eyeBench::io::PresentVertexOut;
import package::lib::fullscreenTri::fullscreenVertex;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> PresentVertexOut {
  var out: PresentVertexOut;
  out.pos = fullscreenVertex(vertexIndex).pos;
  return out;
}
