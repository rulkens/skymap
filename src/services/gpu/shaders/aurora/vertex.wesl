// aurora/vertex.wesl — fullscreen covering triangle; uv matches sceneRayUnproject's mapping.

import package::aurora::io::VSOut;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> VSOut {
  let cornerU = f32(((vertexIndex << 1u) & 2u));
  let cornerV = f32(vertexIndex & 2u);
  var out: VSOut;
  out.clip = vec4<f32>(cornerU * 2.0 - 1.0, 1.0 - cornerV * 2.0, 0.0, 1.0);
  out.uv = vec2<f32>(cornerU, cornerV);
  return out;
}
