// additiveUpsample/vertex.wesl — fullscreen covering-triangle vertex stage.
//
// Identical to compositor/vertex.wesl: synthesise three vertices that cover
// the entire viewport with UVs in [0, 1]².  The fragment stage samples
// the reduced-resolution offscreen at 'in.uv' with a linear sampler, which
// carries the magnification for free.

import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  // Standard 'big triangle' trick — see compositor/vertex.wesl for the
  // why-not-a-quad rationale.
  let cornerU = f32(((vertexIndex << 1u) & 2u));
  let cornerV = f32(vertexIndex & 2u);
  var out: FullscreenOut;
  out.pos = vec4<f32>(cornerU * 2.0 - 1.0, 1.0 - cornerV * 2.0, 0.0, 1.0);
  out.uv = vec2<f32>(cornerU, cornerV);
  return out;
}
