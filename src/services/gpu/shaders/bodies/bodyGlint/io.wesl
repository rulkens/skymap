// bodyGlint/io.wesl — shared inter-stage struct for the black-hole marker
// glints. Imported by bodyGlint/vertex.wesl and bodyGlint/fragment.wesl.
//
// The vertex stage expands each marker into a screen-sized quad and forwards the
// quad corner plus the tint ALREADY PREMULTIPLIED by brightness; the fragment
// draws a soft Gaussian dot in that tint.
//
// ## Why the struct lives here
//
// One authoritative inter-stage declaration makes vertex/fragment @location
// drift structurally impossible — the same reasoning 'starPoints/io.wesl'
// states. The brightness is folded into 'color' in the vertex stage rather
// than carried as a separate varying, so the fragment is byte-for-byte the
// star-point soft-dot.

struct VSOut {
  @builtin(position) clip: vec4<f32>,
  // Quad corner in [-1, +1]^2 — the fragment's distance-from-centre.
  @location(0) uv: vec2<f32>,
  // Albedo tint premultiplied by the per-marker brightness, flat across the quad.
  @location(1) color: vec3<f32>,
};
