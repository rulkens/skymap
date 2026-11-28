// eyeBench/fragment.wesl — scene radiance to the screen through the ACES curve the app also
// offers, after the bench's exposure gain; the swap chain's -srgb view encodes the result.

import package::eyeBench::io::PresentVertexOut;
import package::lib::tonemap::applyAces;

@group(0) @binding(0) var scene: texture_2d<f32>;
@group(0) @binding(1) var<uniform> gain: vec4<f32>; // x = 2^EV, applied before the curve

@fragment
fn fs(in: PresentVertexOut) -> @location(0) vec4<f32> {
  let radiance = textureLoad(scene, vec2<i32>(in.pos.xy), 0).rgb;
  return vec4<f32>(applyAces(radiance * gain.x), 1.0);
}
