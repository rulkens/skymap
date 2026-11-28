// eyeBench/leader/io.wesl — the anatomy leaders: a line and an end dot per label, in device px.

// Room around the ink for the dark casing and its edge fade: the vertex stage widens the quad by
// it, the fragment fades the casing out at its edge.
const CASING_PX: f32 = 1.5;

// Group 0 binding 0: the target's size and the two thicknesses, all device px.
struct LeaderUniforms {
  viewportPx: vec2<f32>,
  widthPx: f32,
  dotRadiusPx: f32,
};

// One instance per leader: seg = (x0, y0, x1, y1), color straight rgba with the label's fade in alpha.
struct LeaderVsIn {
  @location(0) seg: vec4<f32>,
  @location(1) color: vec4<f32>,
};

struct LeaderVsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) color: vec4<f32>,
  // xy: this fragment's offset from the line's axis or the dot's centre, px; z: the ink's half
  // width or the dot's radius; w: 1 for the dot, 0 for the line.
  @location(1) shape: vec4<f32>,
};
