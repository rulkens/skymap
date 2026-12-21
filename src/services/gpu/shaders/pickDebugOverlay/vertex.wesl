// pickDebugOverlay/vertex.wesl — fullscreen covering-triangle stage.
//
// Synthesise three vertices that cover the entire viewport with UVs
// in [0, 1]².  The fragment stage uses 'uv * textureDimensions' to
// index the r32uint pick texture via 'textureLoad'.
//
// Standard 'big triangle' trick — see compositor/vertex.wesl for why
// one over-sized triangle beats a quad-of-two-triangles (no shared
// edge, no helper invocations, one less vertex).

import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  let cornerU = f32(((vertexIndex << 1u) & 2u));
  let cornerV = f32(vertexIndex & 2u);
  var out: FullscreenOut;
  out.pos = vec4<f32>(cornerU * 2.0 - 1.0, 1.0 - cornerV * 2.0, 0.0, 1.0);
  out.uv = vec2<f32>(cornerU, cornerV);
  return out;
}
