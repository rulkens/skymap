// hiiSplat/io.wesl — HiiSplatOut, the vertex-to-fragment interface shared
// by every HII pipeline (young stars, shells/DIG erosion, background
// extras).

struct HiiSplatOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
  // (instance index, bits of the squared cut), as fieldSplat/io.wesl packs them.
  @location(1) @interpolate(flat) instCut: vec2<u32>,
}
