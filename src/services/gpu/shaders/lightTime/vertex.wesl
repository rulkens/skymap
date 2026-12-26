// lightTime/vertex.wesl — a quad over the spheres' NDC bounding rect, emitted
// straight in clip space; forwards NDC for the fragment stage's view ray.

import package::lightTime::io::Uniforms;
import package::lib::ndcQuad::NdcQuadOut;

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

const CORNERS = array<vec2<f32>, 6>(
  vec2<f32>(-1.0, -1.0),
  vec2<f32>( 1.0, -1.0),
  vec2<f32>( 1.0,  1.0),
  vec2<f32>(-1.0, -1.0),
  vec2<f32>( 1.0,  1.0),
  vec2<f32>(-1.0,  1.0),
);

@vertex
fn vs(@builtin(vertex_index) vid: u32) -> NdcQuadOut {
  let ndc = mix(uniforms.rect.xy, uniforms.rect.zw, CORNERS[vid] * 0.5 + 0.5);
  var out: NdcQuadOut;
  out.clipPos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
