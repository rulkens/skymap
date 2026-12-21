// aurora/bandPreview/io.wesl — shared by the band preview's two draws: one stage of the baked
// band laid flat in a strip along the bottom of the view (the dye, the fine fluid's vorticity,
// the vortices as seeded, a scale bar), and the curtain lines over it as geometry from the
// bake's own points. Zoomed, the strip shows a stretch of the tile and grows taller.
// A debug view: every colour is kept dim, since the strip is drawn into HDR ahead of the bloom.

import package::aurora::io::SWING_SHARE;

const MAX_VORTICES: u32 = 32u;

// Mirrored byte-for-byte by createBandPreviewRenderer.ts (576 bytes; its header has the offsets).
struct Preview {
  viewportPx: vec2<f32>,
  // Cells round the tile and across the band.
  size: vec2<f32>,
  stageCount: f32,
  // The stage shown, unless 'follows' is 1: then the one this instant's swing picks at 'activity'.
  pickedStage: f32,
  follows: f32,
  swing: f32,
  activity: f32,
  cellKm: f32,
  // The strip's width in target pixels, from the view's left edge.
  stripWidthPx: f32,
  // Target pixels per CSS pixel: line widths and insets are authored in CSS pixels.
  pixelRatio: f32,
  vortexCount: u32,
  // Points per stage in the line buffer.
  pointCount: u32,
  // How many times the whole tile's size the strip is drawn at, and where along the tile
  // (0..1) its left edge is.
  zoom: f32,
  pan: f32,
  // BandSeed.vortices: xy centre, z core radius, w swirl speed (signed); cells.
  vortices: array<vec4<f32>, MAX_VORTICES>,
}

// Which of the two line sets a draw is.
struct LineSet {
  rgb: vec3<f32>,
  // The stage drawn, or negative for the stage shown.
  stage: f32,
}

struct StripOut {
  @builtin(position) clip: vec4<f32>,
  // 0..1 round the tile and across the band.
  @location(0) tile: vec2<f32>,
}

struct LineOut {
  @builtin(position) clip: vec4<f32>,
  // Target pixels from the line's axis, and the line's half width in them.
  @location(0) across: f32,
  @location(1) @interpolate(flat) halfPx: f32,
}

// The band is 'size.x / size.y' times as long as it is wide.
fn stripHeightPx(preview: Preview) -> f32 {
  return preview.zoom * preview.stripWidthPx * preview.size.y / preview.size.x;
}

// The stage shown, 0 .. stageCount - 1; the march's own pick (bandAt in aurora/fragment.wesl).
fn shownStage(preview: Preview) -> f32 {
  let followed = clamp(preview.activity * (1.0 - SWING_SHARE) + SWING_SHARE * preview.swing, 0.0, 1.0);
  return mix(preview.pickedStage, followed * (preview.stageCount - 1.0), preview.follows);
}

// A point of the tile (cells) in clip space; 'cell.x' is from the strip's left edge.
fn stripClip(preview: Preview, cell: vec2<f32>) -> vec2<f32> {
  let stripShare = vec2<f32>(preview.stripWidthPx, stripHeightPx(preview)) / preview.viewportPx;
  let along = cell / preview.size * vec2<f32>(preview.zoom, 1.0);
  return vec2<f32>(-1.0 + 2.0 * stripShare.x * along.x, -1.0 + 2.0 * stripShare.y * (1.0 - along.y));
}
