// grade/vertex.wesl — the shared fullscreen triangle; reads no binding.

import package::lib::fullscreenTri::FullscreenOut;
import package::lib::fullscreenTri::fullscreenVertex;

@vertex
fn vs(@builtin(vertex_index) vertexIdx: u32) -> FullscreenOut { return fullscreenVertex(vertexIdx); }
