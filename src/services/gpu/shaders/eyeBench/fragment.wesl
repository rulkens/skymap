// eyeBench/fragment.wesl — scene radiance to the screen: a fixed exposure and the ACES curve the
// app also offers; the swap chain's -srgb view encodes the result.

import package::eyeBench::io::PresentVertexOut;
import package::lib::tonemap::applyAces;

@group(0) @binding(0) var scene: texture_2d<f32>;

const EXPOSURE: f32 = 1.0;

@fragment
fn fs(in: PresentVertexOut) -> @location(0) vec4<f32> {
  let radiance = textureLoad(scene, vec2<i32>(in.pos.xy), 0).rgb;
  return vec4<f32>(applyAces(radiance * EXPOSURE), 1.0);
}
