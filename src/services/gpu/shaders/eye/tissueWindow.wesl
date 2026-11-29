// eye/tissueWindow.wesl — a byte-layout contract: `EyeTissueWindow` is packed per frame by
// `writeTissueWindow` (parity test), its own buffer so `EyeUniforms` keeps its size. The bench's
// window into the retina round the cell chain (`EyeDrawFlags.tissueWindow`): the tissue in front of
// a path, along the line of sight, is not drawn, so the path shows from any side and through a cut,
// over the floor the window never opens. Tissue draws discard what it takes and draw nothing in its
// place, so the host may draw the cells in any order after the eye.

import package::eye::io::eye;

struct EyeTissueWindow {
  reach: vec4<f32>, // mm off the sight line: x it opens, y inner layers clear; z behind the path; w points
  bounds: vec4<f32>, // a sphere holding the window: centre, radius (0: no window)
  path: array<vec4<f32>, 8>, // the points in order less the camera position, w their length²
  segments: array<vec4<f32>, 8>, // point i to i + 1: its length², the start's dot with it, 1 / length²
  rim: vec4<f32>, // x: how far past the open reach the surface eases in
};

@group(0) @binding(11) var<uniform> tissueWindow: EyeTissueWindow;

const PATH_POINTS: u32 = 8u;
// Squared length under which a segment lies along the line of sight.
const ALONG_SIGHT_SQ_MM: f32 = 1e-12;

// Squared distances from the point `along` a segment (clamped) to the fragment's sight line: x the
// window's, where behind the path each mm counts open / behind as much (a short reach, so the tissue
// past the cells stays); y sideways alone. The segment as scalars across the sight line (its start's
// squared offset, their dot, its squared length), then the fragment's height over the start, its rise.
fn sightDistanceSq(along: f32, startSideSq: f32, cross: f32, alongSideSq: f32, height: f32, alongHeight: f32, behindPerMm: f32) -> vec2<f32> {
  let share = clamp(along, 0.0, 1.0);
  let sideSq = max(startSideSq + share * (2.0 * cross + share * alongSideSq), 0.0);
  let behind = max(share * alongHeight - height, 0.0) * behindPerMm;
  return vec2<f32>(sideSq + behind * behind, sideSq);
}

// mm from the window's sight lines, x the window's and y sideways only (what the inner layers clear
// by); outside the bounds (always, with no window) past every reach. Per segment the nearest point
// is the projection across the sight line or the straight one: a segment's tube is long in front and
// short behind. Every tissue fragment in the bounds runs this loop, so it works in scalars, and it
// stops once both distances are under `stopMm`, where a nearer segment changes no answer.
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

// Whether the window takes a fragment: a surface (the top, a cut's section) where it opens; an inner
// face between two layers where it clears, wider and blind to the reach behind the path, so the
// layers beside and behind the cells are gone down to the floor.
fn tissueWindowOpens(distanceMm: vec2<f32>) -> bool {
  return distanceMm.x < tissueWindow.reach.x;
}
fn tissueWindowClears(distanceMm: vec2<f32>) -> bool {
  return distanceMm.y < tissueWindow.reach.y;
}

// How far a surface the window leaves takes the floor's look, 1 at the opening to 0 a rim past it,
// so nothing steps where it ends; 0 with no window and outside the bounds, whose radius holds the rim.
fn tissueWindowLift(distanceMm: vec2<f32>) -> f32 {
  let open = tissueWindow.reach.x;
  if (distanceMm.x >= open + tissueWindow.rim.x) {
    return 0.0;
  }
  return 1.0 - smoothstep(open, open + tissueWindow.rim.x, distanceMm.x);
}

// `tissueWindowDistance`'s stops: each a yes / no, settled at the first yes; NO_STOP_MM for none.
const NO_STOP_MM: f32 = 1e18;
fn tissueWindowOpenStop() -> vec2<f32> {
  return vec2<f32>(tissueWindow.reach.x, NO_STOP_MM);
}
fn tissueWindowClearStop() -> vec2<f32> {
  return vec2<f32>(NO_STOP_MM, tissueWindow.reach.y);
}
