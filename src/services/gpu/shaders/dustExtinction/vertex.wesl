// The march's covering triangle: every pixel of the extinction row gets a texel, so a ray that
// misses the dust box writes τ = 0 rather than keeping a stale value.

import package::lib::fullscreenTri::fullscreenVertex;
import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  return fullscreenVertex(vertexIndex);
}
