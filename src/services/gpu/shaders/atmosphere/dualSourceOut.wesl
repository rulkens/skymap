// atmosphere/dualSourceOut.wesl — the dual-source-blended fragment output shared by the
// shell and the aerial-perspective apply: premultiplied emission plus a per-channel
// transmittance as the second blend source. The 'enable dual_source_blending' directive
// stays in each fragment file (it must follow the imports there).

struct DualSourceOut {
  @location(0) @blend_src(0) emission: vec4<f32>,
  @location(0) @blend_src(1) transmit: vec4<f32>,
};
