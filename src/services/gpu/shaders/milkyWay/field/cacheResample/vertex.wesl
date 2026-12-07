// cacheResample/vertex.wesl — fullscreen-triangle vertex stage for the
// direction cache's resample pass. Declared locally per
// lib/fullscreenTri.wesl's own convention (an imported entry point's name
// does not survive linking).

import package::lib::fullscreenTri::fullscreenVertex;
import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  return fullscreenVertex(vertexIndex);
}
