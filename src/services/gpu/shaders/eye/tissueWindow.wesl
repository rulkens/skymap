// eye/tissueWindow.wesl — the bench's window into the retina round the cell chain (`EyeDrawFlags.
// tissueWindow`): the tissue in front of a path through it, along the line of sight, opens to a
// soft edge, so the path shows from any side and through a cut. Each tissue draw's opaque pipeline
// drops the fragments the window takes and its see-through twin (`WINDOW_PASS`, `createEyeRenderer`)
// draws those again, blended, after the host's cells. Its own buffer, so `EyeUniforms` keeps its
// size. Byte layout (176 bytes, `writeTissueWindow`):
//   0..15    look    (x the opacity the open tissue keeps; yzw unused)
//   16..31   reach   (mm off the line of sight: open within x, shut from y; the inner layers clear
//                     within z; w how far behind the path the window runs)
//   32..47   bounds  (a sphere holding the whole window: centre, radius; radius 0 is no window)
//   48..175  path    (8 x vec4: the points in order, w = 1; the first w = 0 ends the path)

import package::eye::io::eye;

struct EyeTissueWindow {
  look: vec4<f32>,
  reach: vec4<f32>,
  bounds: vec4<f32>,
  path: array<vec4<f32>, 8>,
};

@group(0) @binding(11) var<uniform> tissueWindow: EyeTissueWindow;

const PATH_POINTS: u32 = 8u;
// Squared length under which a segment lies along the line of sight.
const ALONG_SIGHT_SQ_MM: f32 = 1e-12;
// The share of the inner layers' clear reach over which they come back [M].
const CLEAR_EASE: f32 = 0.4;

// Squared distances from `offset` (a point less a path point) to the path's sight line there,
// `toward` the camera: x the window's, sideways or behind the path, where the reach is short and
// each mm counts shut / behind as much, so the tissue past the cells stays; y sideways alone.
fn sightDistanceSq(offset: vec3<f32>, toward: vec3<f32>) -> vec2<f32> {
  let reach = tissueWindow.reach;
  let height = dot(offset, toward);
  let side = offset - toward * height;
  let behind = max(-height, 0.0) * reach.y / reach.w;
  let sideSq = dot(side, side);
  return vec2<f32>(sideSq + behind * behind, sideSq);
}

// mm from the window's sight lines: x the window's, y sideways only, which the inner layers clear
// by down to the floor; past every reach outside its bounds (always, with no window). Per segment
// the nearest point is one of two candidates (the projection across the line of sight and the
// straight one), since a segment's tube is long in front of it and short behind.
fn tissueWindowDistance(pointMm: vec3<f32>) -> vec2<f32> {
  let bounds = tissueWindow.bounds;
  if (distance(pointMm, bounds.xyz) >= bounds.w) {
    return vec2<f32>(bounds.w);
  }
  let toward = normalize(eye.cameraPosMm - pointMm);
  var nearestSq = vec2<f32>(bounds.w * bounds.w);
  var start = tissueWindow.path[0].xyz;
  for (var point = 1u; point < PATH_POINTS; point++) {
    let end = tissueWindow.path[point];
    if (end.w == 0.0) {
      break;
    }
    let along = end.xyz - start;
    let toPoint = pointMm - start;
    let alongSide = along - toward * dot(along, toward);
    let sideSq = dot(alongSide, alongSide);
    let across = select(0.0, dot(toPoint - toward * dot(toPoint, toward), alongSide) / sideSq, sideSq > ALONG_SIGHT_SQ_MM);
    let straight = dot(toPoint, along) / max(dot(along, along), ALONG_SIGHT_SQ_MM);
    let byAcross = sightDistanceSq(toPoint - along * clamp(across, 0.0, 1.0), toward);
    let byLine = sightDistanceSq(toPoint - along * clamp(straight, 0.0, 1.0), toward);
    nearestSq = min(nearestSq, min(byAcross, byLine));
    start = end.xyz;
  }
  return sqrt(nearestSq);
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
