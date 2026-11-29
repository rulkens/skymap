// eye/tissueWindow.wesl — the bench's window into the retina round the cell chain (`EyeDrawFlags.
// tissueWindow`): the tissue in front of a path through it, along the line of sight, opens to a
// soft edge, so the path shows from any side and through a cut. Each tissue draw's opaque pipeline
// drops the fragments the window takes and its see-through twin (`WINDOW_PASS`, `createEyeRenderer`)
// draws those again, blended, after the host's cells. Its own buffer, so `EyeUniforms` keeps its
// size. Byte layout (304 bytes, `writeTissueWindow`, rewritten per frame while shown):
//   0..15    look      (x the opacity the open tissue keeps; y the path's point count; zw unused)
//   16..31   reach     (mm off the line of sight: open within x, shut from y; the inner layers
//                       clear within z; w how far behind the path the window runs)
//   32..47   bounds    (a sphere holding the whole window: centre, radius; radius 0 is no window)
//   48..175  path      (8 x vec4: the points in order less the camera position, w their length²)
//   176..303 segments  (8 x vec4, point i to i + 1: x its length², y the start's dot with it,
//                       z 1 / its length²; w unused)

import package::eye::io::eye;

struct EyeTissueWindow {
  look: vec4<f32>,
  reach: vec4<f32>,
  bounds: vec4<f32>,
  path: array<vec4<f32>, 8>,
  segments: array<vec4<f32>, 8>,
};

@group(0) @binding(11) var<uniform> tissueWindow: EyeTissueWindow;

const PATH_POINTS: u32 = 8u;
// Squared length under which a segment lies along the line of sight.
const ALONG_SIGHT_SQ_MM: f32 = 1e-12;
// The share of the inner layers' clear reach over which they come back [M].
const CLEAR_EASE: f32 = 0.4;

// Squared distances from the point `along` a segment (clamped to it) to the fragment's sight line:
// x the window's, sideways or behind the path, where the reach is short and each mm counts shut /
// behind as much, so the tissue past the cells stays; y sideways alone. The segment comes as
// scalars: its start's squared offset across the sight line, that offset's dot with the segment's
// own, the segment's squared length across it, the fragment's height over the start along the
// sight line and the segment's rise along it.
fn sightDistanceSq(along: f32, startSideSq: f32, cross: f32, alongSideSq: f32, height: f32, alongHeight: f32, behindPerMm: f32) -> vec2<f32> {
  let share = clamp(along, 0.0, 1.0);
  let sideSq = max(startSideSq + share * (2.0 * cross + share * alongSideSq), 0.0);
  let behind = max(share * alongHeight - height, 0.0) * behindPerMm;
  return vec2<f32>(sideSq + behind * behind, sideSq);
}

// mm from the window's sight lines: x the window's, y sideways only, which the inner layers clear
// by down to the floor; past every reach outside its bounds (always, with no window). Per segment
// the nearest point is one of two candidates (the projection across the line of sight and the
// straight one), since a segment's tube is long in front of it and short behind. Its hot loop:
// every tissue fragment in the bounds runs it, so it works in scalars, each point's height along
// the sight line against the frame's camera-relative path and segment terms; and it stops once
// both distances are under `stopMm`, where a nearer segment would change nothing its caller reads
// (the stops below).
fn tissueWindowDistance(pointMm: vec3<f32>, stopMm: vec2<f32>) -> vec2<f32> {
  let bounds = tissueWindow.bounds;
  if (distance(pointMm, bounds.xyz) >= bounds.w) {
    return vec2<f32>(bounds.w);
  }
  let toCamera = eye.cameraPosMm - pointMm;
  let sightMm = length(toCamera);
  let toward = toCamera / sightMm;
  let behindPerMm = tissueWindow.reach.y / tissueWindow.reach.w;
  let points = min(u32(tissueWindow.look.y), PATH_POINTS);
  var nearestSq = vec2<f32>(bounds.w * bounds.w);
  let first = tissueWindow.path[0];
  var startHeight = dot(first.xyz, toward);
  var startSideSq = first.w - startHeight * startHeight;
  for (var point = 1u; point < points; point++) {
    let end = tissueWindow.path[point];
    let segment = tissueWindow.segments[point - 1u];
    let endHeight = dot(end.xyz, toward);
    let alongHeight = endHeight - startHeight;
    // Across the sight line: the segment's squared length, and the start's dot with it.
    let alongSideSq = max(segment.x - alongHeight * alongHeight, 0.0);
    let cross = segment.y - startHeight * alongHeight;
    // The fragment sits `sightMm` from the camera, down the sight line from the start's height.
    let height = -sightMm - startHeight;
    let across = select(0.0, -cross / alongSideSq, alongSideSq > ALONG_SIGHT_SQ_MM);
    let straight = (height * alongHeight - cross) * segment.z;
    let byAcross = sightDistanceSq(across, startSideSq, cross, alongSideSq, height, alongHeight, behindPerMm);
    let byLine = sightDistanceSq(straight, startSideSq, cross, alongSideSq, height, alongHeight, behindPerMm);
    nearestSq = min(nearestSq, min(byAcross, byLine));
    if (all(nearestSq < stopMm * stopMm)) {
      break;
    }
    startHeight = endHeight;
    startSideSq = end.w - endHeight * endHeight;
  }
  return sqrt(nearestSq);
}

// Whether the window takes a fragment, the one test both its passes split the tissue by: a surface
// where it is open at all (x within the shut reach), an inner face where it clears at all (y within
// the clear reach).
fn tissueWindowOpens(distanceMm: vec2<f32>) -> bool {
  return distanceMm.x < tissueWindow.reach.y;
}
fn tissueWindowClears(distanceMm: vec2<f32>) -> bool {
  return distanceMm.y < tissueWindow.reach.z;
}

// `tissueWindowDistance`'s stops: an opaque pass only asks those yes / no questions, so it stops at
// the first yes; a see-through pass shades by the cover, which stops changing where the window is
// wide open (x within the open reach) and, for an inner face, wholly clear (y within the clear
// reach's inner share). A distance with no stop of its own stops at NO_STOP_MM.
const NO_STOP_MM: f32 = 1e18;
fn tissueWindowOpenStop() -> vec2<f32> {
  return vec2<f32>(tissueWindow.reach.y, NO_STOP_MM);
}
fn tissueWindowClearStop() -> vec2<f32> {
  return vec2<f32>(NO_STOP_MM, tissueWindow.reach.z);
}
fn tissueWindowCoverStop(innerFace: bool) -> vec2<f32> {
  let reach = tissueWindow.reach;
  return vec2<f32>(reach.x, select(NO_STOP_MM, (1.0 - CLEAR_EASE) * reach.z, innerFace));
}

// 1 where the window is open, easing to 0 at its edge. With no window both edges are 0, where
// smoothstep is undefined: the test before it answers.
fn tissueWindowOpen(distanceMm: vec2<f32>) -> f32 {
  let reach = tissueWindow.reach;
  if (distanceMm.x >= reach.y) {
    return 0.0;
  }
  return 1.0 - smoothstep(reach.x, reach.y, distanceMm.x);
}

// How clear an inner layer's face is here, 1 to 0 over the outer CLEAR_EASE of its reach: wider
// than the window and blind to the short reach behind the path, so the layers a look through it
// meets beside the cells and behind them clear down to the floor; a step back to opaque would
// draw a hard wall.
fn tissueWindowClear(distanceMm: vec2<f32>) -> f32 {
  let reachMm = tissueWindow.reach.z;
  if (distanceMm.y >= reachMm) {
    return 0.0;
  }
  return 1.0 - smoothstep((1.0 - CLEAR_EASE) * reachMm, reachMm, distanceMm.y);
}

// The opacity a surface the window opens keeps: its glass inside, all of it at the edge.
fn tissueWindowCover(open: f32) -> f32 {
  return 1.0 - open * (1.0 - tissueWindow.look.x);
}

// The opacity a cleared inner face keeps: a faint glass sheet inside the window, none beside it,
// all of it again past its clear reach.
fn tissueWindowSheet(open: f32, clear: f32) -> f32 {
  return 1.0 - clear * (1.0 - open * tissueWindow.look.x);
}

// CANDIDATE (screen door, `EyeTissueWindow.screenDoor`): the samples of `samples` a fragment covering
// `cover` of its pixel takes, so one opaque draw holds the window and depth sorts it against the
// cells. cover x samples is rounded by a 4 x 4 ordered (Bayer) threshold fixed to the screen pixel,
// so the fractions in between average out over the tile and the pattern holds still on screen.
// `layer` shifts the tile and rotates the mask, so stacked faces of the window take different
// pixels and samples (else the front one hides the rest behind the same samples). No reads.
fn tissueWindowSampleMask(cover: f32, pixel: vec2<f32>, layer: u32, samples: u32) -> u32 {
  let cell = (vec2<u32>(pixel) + vec2<u32>(layer, 2u * layer)) & vec2<u32>(3u);
  let mixed = cell.x ^ cell.y;
  let rank = ((mixed & 1u) << 3u) | ((cell.y & 1u) << 2u) | (mixed & 2u) | ((cell.y >> 1u) & 1u);
  let taken = u32(clamp(floor(cover * f32(samples) + (f32(rank) + 0.5) / 16.0), 0.0, f32(samples)));
  let every = (1u << samples) - 1u;
  let first = (1u << taken) - 1u;
  let turn = layer % samples;
  return ((first << turn) | (first >> (samples - turn))) & every;
}
