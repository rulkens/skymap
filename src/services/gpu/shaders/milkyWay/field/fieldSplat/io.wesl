// fieldSplat/io.wesl — FieldSplatOut, the vertex-to-fragment interface for
// the primary field emission pass (disc/arm/bulge, one quad per component).

struct FieldSplatOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) ndc: vec2<f32>,
  // (instance index, bits of the squared cut). One flat slot for both: every
  // further interpolant costs each fragment.
  @location(1) @interpolate(flat) instCut: vec2<u32>,
}
