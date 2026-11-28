// eye/clip.wesl — the bench's cut view: one plane (io.wesl `clipPlane`, unit normal) removes the half
// of the eye where dot(normal, point) > offset, and its edge (io.wesl `cutEdge`) is crisp, a rounded
// lip (`cutBevel`, shading only) or a ghost that dissolves past the plane by blue-noise dither. Every
// sub-layer fragment calls both, so a new one gets the edge for free. All zero is no cut and a crisp
// edge: one dot product and a never-taken discard, the normal untouched.

import package::eye::io::eye;

// The ghost's kept share falls linearly with distance past the plane, with no blending and no
// sorting. Thresholds are the shared blue-noise mask's slice 0 (slices stacked down the texture;
// r8 ranks, so the kept share is exact): the eye has no temporal accumulation, so no slice cycling.
@group(0) @binding(9) var blueNoiseMask: texture_2d<f32>;
// Under this the bend's direction is along the normal already, so there is no lip to round.
const BEVEL_TANGENT_MIN: f32 = 1e-4;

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
