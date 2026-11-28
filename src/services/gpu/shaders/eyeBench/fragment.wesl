// eyeBench/fragment.wesl — scene radiance to the screen through the ACES curve the app also
// offers, at unit exposure; the swap chain's -srgb view encodes the result.

import package::eyeBench::io::PresentVertexOut;
import package::lib::tonemap::applyAces;

@group(0) @binding(0) var scene: texture_2d<f32>;

@fragment
fn fs(in: PresentVertexOut) -> @location(0) vec4<f32> {
  let radiance = textureLoad(scene, vec2<i32>(in.pos.xy), 0).rgb;
  return vec4<f32>(applyAces(radiance), 1.0);
}
