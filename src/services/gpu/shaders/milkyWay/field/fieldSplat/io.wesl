// fieldSplat/io.wesl — FieldSplatOut, the vertex-to-fragment interface for
// the primary field emission pass (disc/arm/bulge, one quad per component).
// The flat lanes are everything the fragment needs from its component,
// derived once per instance in vertex.wesl so the fragment reads no storage.
// No 'corner' varying, unlike hiiSplat/io.wesl's HiiSplatOut: this pass has
// no quad-cap feather (io.wesl's perf.x is always 0 here, see vertex.wesl).

struct FieldSplatOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
  @location(1) @interpolate(flat) invCovDiagonal: vec3<f32>,
  @location(2) @interpolate(flat) invCovOffDiagonal: vec3<f32>,
  // eye - centre, and M times it (the ray quadratic's linear term is its dot
  // with the ray direction).
  @location(3) @interpolate(flat) originFromCenter: vec3<f32>,
  @location(4) @interpolate(flat) invCovTimesOrigin: vec3<f32>,
  // xyz: colour * amplitude * renorm. w: 1 for a primary-galaxy component
  // (the dust attenuates it), 0 for an extra.
  @location(5) @interpolate(flat) radianceAndDustFlag: vec4<f32>,
}
