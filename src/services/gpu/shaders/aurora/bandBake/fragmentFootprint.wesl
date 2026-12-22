// aurora/bandBake/fragmentFootprint.wesl — one stroke's Gaussian; the pipeline adds them up.

import package::aurora::bandBake::io::SplatOut;

@fragment
fn fs(in: SplatOut) -> @location(0) vec4<f32> {
  let width = in.stroke.y;
  return vec4<f32>(in.stroke.x * exp(-dot(in.offset, in.offset) / (2.0 * width * width)), 0.0, 0.0, 0.0);
}
