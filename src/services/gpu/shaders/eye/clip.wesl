// eye/clip.wesl — what the eye leaves out. The bench's cut: one plane (io.wesl `clipPlane`) removes
// the half where dot(normal, point) > offset, its edge (`cutEdge`) crisp, a rounded lip (`cutBevel`,
// shading only) or a ghost dissolving past the plane; with no cut it costs one dot product. The far
// ends (`endFaded`): muscles, optic nerve and annulus thin to nothing, so they read as running on
// rather than cut off. And a clear surface the camera passes through (`nearPresence`).

import package::eye::io::eye;
import package::eye::light::EYE_CENTRE_MM;
import package::eye::light::diffuseIrradiance;
import package::lib::math::PI;

// The ghost keeps a share falling linearly past the plane, no blending or sorting: thresholds from
// the blue-noise mask's slice 0 (r8 ranks: exact shares); no temporal accumulation, so no cycling.
@group(0) @binding(9) var blueNoiseMask: texture_2d<f32>;
// Under this the bend's direction is along the normal already, so there is no lip to round.
const BEVEL_TANGENT_MIN: f32 = 1e-4;
// Interleaved gradient noise (Jimenez 2014): as fine and screen-still as the mask, without its read.
const DITHER_STEP = vec2<f32>(0.06711056, 0.00583715);
const DITHER_SCALE: f32 = 52.9829189;
// Linear albedo of the walls a cut opens: a dark, warm pigment, like the choroid behind the
// retina; any darker and the bowl's curvature no longer reads under the studio light.
const INNER_WALL_ALBEDO = vec3<f32>(0.15, 0.09, 0.075);
// A clear surface fades out over this range of its distance from the camera, mm: gone before the
// bench's 0.05 mm near plane would cut it, and its reflection and shading with it.
const NEAR_FADE_MM = vec2<f32>(0.1, 0.6);

// 1 beyond the fade, 0 at the camera; the same either way through, so wheeling in and out mirror.
fn nearPresence(pointMm: vec3<f32>) -> f32 {
  return smoothstep(NEAR_FADE_MM.x, NEAR_FADE_MM.y, distance(pointMm, eye.cameraPosMm));
}

// `fragPx` is the fragment's pixel position (`@builtin(position).xy`): the dither cell.
fn cutAway(pointMm: vec3<f32>, fragPx: vec2<f32>) -> bool {
  let distanceMm = dot(eye.clipPlane.xyz, pointMm) - eye.clipPlane.w;
  if (eye.cutEdge.y <= 0.0) {
    return distanceMm > 0.0;
  }
  if (distanceMm <= 0.0) {
    return false;
  }
  let size = textureDimensions(blueNoiseMask).x;
  let threshold = textureLoad(blueNoiseMask, vec2<u32>(fragPx) % size, 0).r;
  return distanceMm > eye.cutEdge.y * (1.0 - threshold);
}

// The kept share eases (smoothstep, no edge to its ramp) from 0 at the far end to 1 at
// `endFadeMm` before it; past the end nothing is kept. `fragPx` as in `cutAway`.
fn endFaded(fromEndMm: f32, fragPx: vec2<f32>) -> bool {
  if (eye.endFadeMm <= 0.0) {
    return false;
  }
  let rank = fract(DITHER_SCALE * fract(dot(floor(fragPx), DITHER_STEP)));
  return rank >= smoothstep(0.0, eye.endFadeMm, fromEndMm);
}

// A fading end seen down its length would show the shell hollow: a two-faced part keeps a back
// face only inside its fading end (dithered as its front), the far side standing in for the solid.
fn backHidden(fromEndMm: f32, front: bool) -> bool {
  return !front && !(eye.endFadeMm > 0.0 && fromEndMm < eye.endFadeMm);
}

// mm before the optic nerve's cut end, along the nerve (from the globe centre to `cut`, the end's
// centroid): the distance the nerve, its cut face and the annulus round it fade by. The muscles
// end within ~1 mm of the same plane but fade along their own fibres (`muscleFarEndMm`).
fn nerveEndMm(pointMm: vec3<f32>, cut: vec3<f32>) -> f32 {
  return dot(cut - pointMm, normalize(cut - EYE_CENTRE_MM));
}

// The walls a cut opens, under the same diffuse light; `normal` faces into the part.
fn innerWallRadiance(pointMm: vec3<f32>, normal: vec3<f32>) -> vec3<f32> {
  return INNER_WALL_ALBEDO / PI * diffuseIrradiance(pointMm, normal);
}

// A rounded lip of the bevel width, split between the two faces it joins: `normal` turns toward
// `toward` from 0 at `distanceMm` = width to 45 degrees at 0, where the other face's half takes over.
fn bevelToward(normal: vec3<f32>, toward: vec3<f32>, distanceMm: f32) -> vec3<f32> {
  let widthMm = eye.cutEdge.x;
  let tangent = toward - normal * dot(toward, normal);
  let tangentLength = length(tangent);
  if (widthMm <= 0.0 || distanceMm >= widthMm || tangentLength < BEVEL_TANGENT_MIN) {
    return normal;
  }
  // Across a round of radius r, the normal at distance x from its foot leans asin(x / r).
  let lean = 0.5 * asin(clamp(1.0 - max(distanceMm, 0.0) / widthMm, 0.0, 1.0));
  return normalize(cos(lean) * normal + sin(lean) * tangent / tangentLength);
}

// The surfaces near the plane lean toward the cut's own normal.
fn cutBevel(pointMm: vec3<f32>, normal: vec3<f32>) -> vec3<f32> {
  return bevelToward(normal, eye.clipPlane.xyz, eye.clipPlane.w - dot(eye.clipPlane.xyz, pointMm));
}
