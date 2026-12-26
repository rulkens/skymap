// starAggregateUpsample/vertex.wesl — fullscreen covering-triangle vertex
// stage. Identical to additiveUpsample/vertex.wesl: synthesise three vertices
// that cover the whole viewport with uv in [0,1]^2. The fragment samples the
// low-res 'star-aggregates' offscreen at 'in.uv' with a linear sampler, which
// gives the 2x bilinear upscale for free.

import package::lib::fullscreenTri::FullscreenOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> FullscreenOut {
  // Standard 'big triangle' trick -- see compositor/vertex.wesl for the
  // why-not-a-quad rationale.
  let cornerU = f32(((vertexIndex << 1u) & 2u));
  let cornerV = f32(vertexIndex & 2u);
  var out: FullscreenOut;
  out.pos = vec4<f32>(cornerU * 2.0 - 1.0, 1.0 - cornerV * 2.0, 0.0, 1.0);
  out.uv = vec2<f32>(cornerU, cornerV);
  return out;
}
