// eye/tissueWindow.wesl — the bench's window into the retina round the cell chain (`EyeDrawFlags.
// tissueWindow`): the tissue in front of a path through it, along the line of sight, is not drawn,
// so the path shows from any side and through a cut, over the floor the window never opens. Each
// tissue draw discards the fragments the window takes; nothing is drawn in their place, so the host
// may draw the cells in any order after the eye. Its own buffer, so `EyeUniforms` keeps its size.
// Byte layout (304 bytes, `writeTissueWindow`, rewritten per frame while shown):
//   0..15    reach     (mm off the line of sight: x the window opens within, y the inner layers
//                       clear within; z how far behind the path it runs; w the path's point count)
//   16..31   bounds    (a sphere holding the whole window: centre, radius; radius 0 is no window)
//   32..159  path      (8 x vec4: the points in order less the camera position, w their length²)
//   160..287 segments  (8 x vec4, point i to i + 1: x its length², y the start's dot with it,
//                       z 1 / its length²; w unused)
//   288..303 rim       (x how far past the open reach the surface eases in; yzw unused)

import package::eye::io::eye;

struct EyeTissueWindow {
  reach: vec4<f32>,
  bounds: vec4<f32>,
  path: array<vec4<f32>, 8>,
  segments: array<vec4<f32>, 8>,
  rim: vec4<f32>,
};

@group(0) @binding(11) var<uniform> tissueWindow: EyeTissueWindow;

const PATH_POINTS: u32 = 8u;
// Squared length under which a segment lies along the line of sight.
const ALONG_SIGHT_SQ_MM: f32 = 1e-12;

// Squared distances from the point `along` a segment (clamped to it) to the fragment's sight line:
// x the window's, sideways or behind the path, where the reach is short and each mm counts open /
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
  let behindPerMm = tissueWindow.reach.x / tissueWindow.reach.z;
  let points = min(u32(tissueWindow.reach.w), PATH_POINTS);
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

// Whether the window takes a fragment: a surface (the top, a cut's section) where it opens, an
// inner face between two layers where it clears, wider and blind to the short reach behind the
// path, so the layers a look through it meets beside the cells and behind them are gone down to
// the floor.
fn tissueWindowOpens(distanceMm: vec2<f32>) -> bool {
  return distanceMm.x < tissueWindow.reach.x;
}
fn tissueWindowClears(distanceMm: vec2<f32>) -> bool {
  return distanceMm.y < tissueWindow.reach.y;
}

// How far a surface the window leaves stands lifted off toward the floor, 1 at the opening to 0
// a rim past it: it takes the floor's look there, so nothing steps where the surface ends. Exactly
// 0 with no window (and outside its bounds, whose radius holds the rim).
fn tissueWindowLift(distanceMm: vec2<f32>) -> f32 {
  let open = tissueWindow.reach.x;
  if (distanceMm.x >= open + tissueWindow.rim.x) {
    return 0.0;
  }
  return 1.0 - smoothstep(open, open + tissueWindow.rim.x, distanceMm.x);
}

// `tissueWindowDistance`'s stops: each question is a yes / no, settled at the first yes. A distance
// with no stop of its own stops at NO_STOP_MM.
const NO_STOP_MM: f32 = 1e18;
fn tissueWindowOpenStop() -> vec2<f32> {
  return vec2<f32>(tissueWindow.reach.x, NO_STOP_MM);
}
fn tissueWindowClearStop() -> vec2<f32> {
  return vec2<f32>(NO_STOP_MM, tissueWindow.reach.y);
}
