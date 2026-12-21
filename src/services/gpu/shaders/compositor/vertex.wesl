// compositor/vertex.wesl — fullscreen 'covering triangle' vertex stage.
//
// The smallest vertex stage in the engine: no per-vertex inputs, no
// uniforms, no bindings. The vs() entry point synthesises clip-space
// positions and matching UVs directly from the built-in 'vertex_index',
// drawing a single triangle whose three vertices sit at (-1,1),
// (3,1), (-1,-3) in clip space. That triangle covers the entire
// viewport [-1, 1]² with a 50% overdraw budget that's free because we
// never sample those off-screen pixels.
//
// ## Why a covering triangle, not a quad
//
// The classic post-process geometry is a fullscreen quad — two
// triangles meeting at a shared edge through the centre of the
// viewport. That edge is a problem: GPUs rasterise triangle pairs
// independently and the rasteriser's centre-sample rule can drop
// pixels right on the shared edge depending on sub-pixel positions.
// A single covering triangle has no shared edge inside the viewport,
// so every pixel is unambiguously inside exactly one triangle. The
// off-screen overdraw beyond [-1, 1]² is free — the GPU's clip
// hardware discards those fragments before fragment shading.

import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  // Standard 'big triangle' trick: vertex indices 0,1,2 produce UVs
  // (0,0), (2,0), (0,2) which map to clip-space positions (-1,1),
  // (3,1), (-1,-3) — a single triangle that covers [-1,1]² with the
  // off-screen corners safely clipped.
  let cornerU = f32(((vertexIndex << 1u) & 2u));
  let cornerV = f32(vertexIndex & 2u);
  var out: FullscreenOut;
  out.pos = vec4<f32>(cornerU * 2.0 - 1.0, 1.0 - cornerV * 2.0, 0.0, 1.0);
  out.uv = vec2<f32>(cornerU, cornerV);
  return out;
}
