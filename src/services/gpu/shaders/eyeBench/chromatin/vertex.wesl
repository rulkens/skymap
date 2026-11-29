// eyeBench/chromatin/vertex.wesl — the chromatin's items (vsBead) and their linkers (vsLinker), one
// instance per item (item.wesl). An item thinning away shrinks to nothing over its fade (no blending
// and no sample mask, so the depth test stays early); it is dropped whole, as a zero-area quad, once
// gone, with its centre outside the envelope mask or past the cut, or holding the camera.

import package::eye::io::eye;
import package::eyeBench::chromatin::io::ChromatinBeadOut;
import package::eyeBench::chromatin::io::ChromatinLinkerOut;
import package::eyeBench::chromatin::io::frame;
import package::eyeBench::chromatin::io::mask;
import package::eyeBench::chromatin::io::maskSampler;
import package::eyeBench::chromatin::io::tiles;
import package::eyeBench::chromatin::item::EMPTY_KIND;
import package::eyeBench::chromatin::item::chromatinItemAt;
import package::eyeBench::chromatin::item::chromatinLevel;
import package::eyeBench::chromatin::item::itemCentre;
import package::eyeBench::chromatin::item::itemHasLinker;
import package::eyeBench::chromatin::item::itemKind;
import package::eyeBench::chromatin::item::itemLinkerEnd;
import package::eyeBench::chromatin::item::itemLinkerStart;
import package::eyeBench::chromatin::item::itemRotation;
import package::eyeBench::chromatin::item::quadCorner;
import package::eyeBench::chromatin::item::rotateByQuat;

// A centre's mask value under this drops the item whole: the envelope at the mask's half level.
const MASK_KEEP: f32 = 0.5;
// Nearer than this many of its own radii the camera is about to enter the item: dropped.
const NEAR_REACH: f32 = 1.5;
// DNA is 2 nm across.
const LINKER_RADIUS_NM: f32 = 1.0;
const DROPPED = vec4<f32>(0.0, 0.0, 2.0, 1.0);

// Whether an item's centre lies inside the envelope and on the kept side of the cut.
fn kept(tile: u32, centre: vec3<f32>) -> bool {
  let uvw = (tiles[tile].maskFromTile * vec4<f32>(centre, 1.0)).xyz;
  let point = (tiles[tile].eyeFromTile * vec4<f32>(centre, 1.0)).xyz;
  let inside = textureSampleLevel(mask, maskSampler, uvw, 0.0).r >= MASK_KEEP;
  return inside && dot(eye.clipPlane.xyz, point) <= eye.clipPlane.w;
}

@vertex
fn vsBead(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> ChromatinBeadOut {
  var out: ChromatinBeadOut;
  out.clip = DROPPED;
  let item = chromatinItemAt(vertexIndex, instanceIndex);
  let kind = itemKind(item.index);
  if (kind == EMPTY_KIND) {
    return out;
  }
  let centre = itemCentre(item.index);
  let camera = tiles[item.tile].cameraNm.xyz;
  let distance = length(camera - centre);
  let level = chromatinLevel(distance, item.chunk, item.rank);
  if (level.cover <= 0.0 || !kept(item.tile, centre)) {
    return out;
  }
  // Far items round to the sphere of the same mean cross-section as they grow.
  let shape = frame.kinds[kind].xyz;
  let sphere = sqrt((shape.x * shape.y + shape.y * shape.z + shape.z * shape.x) / 3.0);
  let axes = mix(shape, vec3<f32>(sphere), level.rounding) * (level.growth * level.cover);
  let reach = max(axes.x, max(axes.y, axes.z));
  if (distance < NEAR_REACH * reach) {
    return out;
  }
  // The square at the centre's depth that holds the silhouette of a sphere of that reach.
  let half = reach * distance / sqrt(distance * distance - reach * reach);
  let forward = (camera - centre) / distance;
  let helper = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(forward.y) > 0.9);
  let right = normalize(cross(helper, forward));
  let up = cross(forward, right);
  let corner = quadCorner(vertexIndex);
  let position = centre + (corner.x * right + corner.y * up) * half;
  let rotation = itemRotation(item.index);
  let inverse = vec4<f32>(-rotation.xyz, rotation.w);
  out.clip = tiles[item.tile].clipFromTile * vec4<f32>(position, 1.0);
  out.origin = rotateByQuat(inverse, position - centre) / axes;
  out.direction = rotateByQuat(inverse, position - camera) / axes;
  out.centreNm = centre;
  out.rotation = rotation;
  out.axes = axes;
  out.tileKind = item.tile | (kind << 16u);
  return out;
}

@vertex
fn vsLinker(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> ChromatinLinkerOut {
  var out: ChromatinLinkerOut;
  out.clip = DROPPED;
  let item = chromatinItemAt(vertexIndex, instanceIndex);
  if (itemKind(item.index) == EMPTY_KIND || !itemHasLinker(item.index)) {
    return out;
  }
  let centre = itemCentre(item.index);
  let camera = tiles[item.tile].cameraNm.xyz;
  let level = chromatinLevel(length(camera - centre), item.chunk, item.rank);
  // A linker fades out over the first doubling, while its bead rounds off.
  let cover = level.cover * (1.0 - level.rounding);
  if (cover <= 0.0 || !kept(item.tile, centre)) {
    return out;
  }
  let start = centre + itemLinkerStart(item.index);
  let end = centre + itemLinkerEnd(item.index);
  let along = end - start;
  let toCamera = camera - 0.5 * (start + end);
  let sideways = cross(along, toCamera);
  if (dot(sideways, sideways) == 0.0) {
    return out;
  }
  let side = normalize(sideways);
  let corner = quadCorner(vertexIndex);
  let position = select(start, end, corner.x > 0.0) + side * corner.y * (LINKER_RADIUS_NM * cover);
  out.clip = tiles[item.tile].clipFromTile * vec4<f32>(position, 1.0);
  out.positionNm = position;
  out.across = corner.y;
  out.side = side;
  out.facing = normalize(cross(side, along)) * sign(dot(cross(side, along), toCamera));
  out.tile = item.tile;
  return out;
}
