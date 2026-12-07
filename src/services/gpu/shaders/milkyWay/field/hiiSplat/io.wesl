// hiiSplat/io.wesl — HiiSplatOut, the vertex-to-fragment interface shared
// by every HII pipeline (young stars, shells/DIG erosion, background
// extras). The flat lanes are everything a fragment needs from its
// component, derived once per instance in vertex.wesl so no fragment reads
// 'comps'. Carries 'corner' — contrast fieldSplat/io.wesl's FieldSplatOut —
// because every HII draw's header can carry a live quad cap (io.wesl's
// perf.x doc), and shadeCommon.wesl's quadCapFeather needs the quad-local
// coordinate to fade a truncated edge.

struct HiiSplatOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
  @location(1) corner: vec2<f32>,
  @location(2) @interpolate(flat) invCovDiagonal: vec3<f32>,
  @location(3) @interpolate(flat) invCovOffDiagonal: vec3<f32>,
  // eye - centre, and M times it (the ray quadratic's linear term is its dot
  // with the ray direction).
  @location(4) @interpolate(flat) originFromCenter: vec3<f32>,
  @location(5) @interpolate(flat) invCovTimesOrigin: vec3<f32>,
  // xyz: colour * amplitude. w: 1 for a primary-galaxy component (the dust
  // attenuates it), 0 for an extra.
  @location(6) @interpolate(flat) radianceAndDustFlag: vec4<f32>,
  // The record's textureWeight and starsWeight (records.wesl), then the
  // near-camera fade in 0..1.
  @location(7) @interpolate(flat) textureStarsFade: vec3<f32>,
}
