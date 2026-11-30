// retinalCells/chromatin/vertex.wesl — the chromatin's items (vsBead) and their linkers (vsLinker), one
// instance per item (item.wesl). An item thinning away shrinks to nothing over its fade (no blending
// and no sample mask, so the depth test stays early); it is dropped whole, as a zero-area quad, once
// gone, with its centre outside the envelope mask or past the cut, or holding the camera.

import package::eye::io::eye;
import package::retinalCells::chromatin::io::ChromatinBeadOut;
import package::retinalCells::chromatin::io::ChromatinLinkerOut;
import package::retinalCells::chromatin::io::frame;
import package::retinalCells::chromatin::io::mask;
import package::retinalCells::chromatin::io::maskSampler;
import package::retinalCells::chromatin::io::rimKeep;
import package::retinalCells::chromatin::io::tiles;
import package::retinalCells::chromatin::item::itemFarRotation;
import package::retinalCells::chromatin::item::itemFarShape;
import package::retinalCells::chromatin::item::itemNearFraction;
import package::retinalCells::chromatin::io::ChromatinNucleosomeOut;
import package::retinalCells::chromatin::item::CORNERS;
import package::retinalCells::chromatin::item::ChromatinItem;
import package::retinalCells::chromatin::nucleosome::CORE_RINGS;
import package::retinalCells::chromatin::nucleosome::CORE_SIDES;
import package::retinalCells::chromatin::nucleosome::LINKER_RINGS;
import package::retinalCells::chromatin::nucleosome::NUCLEOSOME_REACH_NM;
import package::retinalCells::chromatin::nucleosome::NucleosomeVertex;
import package::retinalCells::chromatin::nucleosome::TUBE_SIDES;
import package::retinalCells::chromatin::nucleosome::WRAP_RINGS;
import package::retinalCells::chromatin::nucleosome::capVertex;
import package::retinalCells::chromatin::nucleosome::coreVertex;
import package::retinalCells::chromatin::nucleosome::linkerVertex;
import package::retinalCells::chromatin::nucleosome::wrapVertex;
import package::retinalCells::chromatin::item::CHUNK_ITEMS;
import package::retinalCells::chromatin::item::EMPTY_KIND;
import package::retinalCells::chromatin::item::chromatinItemAt;
import package::retinalCells::chromatin::item::chromatinLevel;
import package::retinalCells::chromatin::item::itemCentre;
import package::retinalCells::chromatin::item::itemHasIncoming;
import package::retinalCells::chromatin::item::itemKind;
import package::retinalCells::chromatin::item::itemLinkerNm;
import package::retinalCells::chromatin::item::itemPrev;
import package::retinalCells::chromatin::item::itemRotation;
import package::retinalCells::chromatin::item::quadCorner;
import package::retinalCells::chromatin::item::rotateByQuat;

// A centre's mask value under this drops the item whole: the envelope at the mask's half level.
const MASK_KEEP: f32 = 0.5;
// Nearer than this many of its own radii the camera is about to enter the item: dropped.
const NEAR_REACH: f32 = 1.5;
// DNA is 2 nm across.
const LINKER_RADIUS_NM: f32 = 1.0;
// Linker DNA goes once its nucleosome's bead is this far rounded to its far shape: 1.4 µm off, where
// the haze leaves ~1 % of it (fragment.wesl `clearAt`) [A].
const LINKER_LAST_ROUNDING: f32 = 0.5;
// A tile's side, nm (CHROMATIN_TILE_UM); items sit round its centre.
const TILE_NM: f32 = 1000.0;
// Full size up to f32 rounding (item.wesl's window ends a hair past rank 63's offset).
const FULL_COVER: f32 = 0.99;
const DROPPED = vec4<f32>(0.0, 0.0, 2.0, 1.0);
// A nucleosome nearer than DETAIL_FAR_NM is drawn as its mesh with its incoming linker DNA
// (vsNucleosome), farther as the painted ellipsoid, ~120 px across there on a 3200 px canvas [A].
// The near draw keeps every item of its chunks: 2^6 = CHUNK_ITEMS (item.wesl).
const NEAR_DRAW_CODE: u32 = 6u;
const DETAIL_FAR_NM: f32 = 300.0;
// The light neighbours leave an item: 1 − this × their volume fraction (near within 30 nm, far
// within 74 nm), no darker than LIGHT_FLOOR. By eye [A].
const NEAR_SHADOW: f32 = 1.2;
const FAR_SHADOW: f32 = 2.0;
const LIGHT_FLOOR: f32 = 0.5;
// The stored volume fractions' full scale (bakeChromatinCube.py FRACTION_FULL).
const FRACTION_FULL: f32 = 0.6;

// Whether an item's centre lies inside the envelope and on the kept side of the cut.
fn kept(tile: u32, centre: vec3<f32>) -> bool {
  let uvw = (tiles[tile].maskFromTile * vec4<f32>(centre, 1.0)).xyz;
  let point = (tiles[tile].eyeFromTile * vec4<f32>(centre, 1.0)).xyz;
  let inside = textureSampleLevel(mask, maskSampler, uvw, 0.0).r >= MASK_KEEP;
  return inside && dot(eye.clipPlane.xyz, point) <= eye.clipPlane.w;
}

// The empty stretch of the sight line to a point of the tile, nm: its corners' (io.wesl `emptyNm`)
// trilinear at the point. Neighbouring tiles share their corners' values, so it has no step at a
// tile face, where a value per tile left a seam in the haze.
fn emptyAt(tile: u32, centre: vec3<f32>) -> f32 {
  let along = saturate(centre / TILE_NM + 0.5);
  let face = mix(tiles[tile].emptyNm[0], tiles[tile].emptyNm[1], along.z);
  let edge = mix(face.xz, face.yw, along.x);
  return mix(edge.x, edge.y, along.y);
}

// Whether an item lies within the seen depth of chromatin (its sight line less its empty stretch);
// the haze has reached the wall colour there (fragment.wesl `clearAt`).
fn seenAt(distance: f32, empty: f32) -> bool {
  return distance - empty < frame.seenDepthNm;
}

fn farKeepAt(tile: u32, centre: vec3<f32>) -> f32 {
  let uvw = (tiles[tile].maskFromTile * vec4<f32>(centre, 1.0)).xyz;
  return textureSampleLevel(rimKeep, maskSampler, uvw, 0.0).r;
}

// Half extents with the same mean cross-section as a sphere of `radius`, in the ratios `ratios`.
fn axesLike(ratios: vec3<f32>, radius: f32) -> vec3<f32> {
  let mean = sqrt((ratios.x * ratios.y + ratios.y * ratios.z + ratios.z * ratios.x) / 3.0);
  return ratios * (radius / mean);
}

// An item as drawn this frame (`shown` false: not at all).
struct PlacedItem {
  shown: bool,
  centre: vec3<f32>,
  camera: vec3<f32>,
  distance: f32,
  kind: u32,
  axes: vec3<f32>,
  rotation: vec4<f32>,
  // 0 for a nucleosome near enough for its mesh; from 1 to 2 how far its painted wrap has faded
  // (fragment.wesl); 2 for a machine.
  detail: f32,
  // `emptyAt` its centre, nm.
  empty: f32,
  // The tile slot, the kind and the light its neighbours leave it (ChromatinBeadOut.tileKind).
  tileKind: u32,
};

fn placeItem(item: ChromatinItem) -> PlacedItem {
  var placed: PlacedItem;
  placed.kind = itemKind(item.index);
  if (placed.kind == EMPTY_KIND) {
    return placed;
  }
  let centre = itemCentre(item.index);
  let camera = tiles[item.tile].cameraNm;
  let distance = length(camera - centre);
  let level = chromatinLevel(distance, item.chunk, item.rank, farKeepAt(item.tile, centre));
  let cover = level.cover;
  let empty = emptyAt(item.tile, centre);
  if (cover <= 0.0 || !seenAt(distance, empty) || !kept(item.tile, centre)) {
    return placed;
  }
  placed.empty = empty;
  // Far items take the shape of their neighbourhood as they grow (the chain's local run, its
  // principal axes), keeping the mean cross-section, so they read as fibres and clumps.
  let shape = frame.kinds[placed.kind].xyz;
  let sphere = sqrt((shape.x * shape.y + shape.y * shape.z + shape.z * shape.x) / 3.0);
  let far = itemFarShape(item.index);
  let own = itemRotation(item.index);
  let farTurn = itemFarRotation(item.index);
  let fraction = mix(f32(itemNearFraction(item.index)) / 255.0, far.w, level.rounding) * FRACTION_FULL;
  let light = max(LIGHT_FLOOR, 1.0 - mix(NEAR_SHADOW, FAR_SHADOW, level.rounding) * fraction);
  placed.shown = true;
  placed.centre = centre;
  placed.camera = camera.xyz;
  placed.distance = distance;
  placed.axes = mix(shape, axesLike(far.xyz, sphere), level.rounding) * (level.growth * cover);
  placed.rotation = normalize(mix(own, farTurn * sign(dot(own, farTurn) + 1e-6), level.rounding));
  placed.detail = select(2.0, select(0.0, 1.0, distance >= DETAIL_FAR_NM) + level.rounding, placed.kind == 0u);
  placed.tileKind = item.tile | (placed.kind << 16u) | (u32(round(light * 255.0)) << 24u);
  return placed;
}

@vertex
fn vsBead(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> ChromatinBeadOut {
  var out: ChromatinBeadOut;
  out.clip = DROPPED;
  let item = chromatinItemAt(vertexIndex, instanceIndex);
  let placed = placeItem(item);
  let reach = max(placed.axes.x, max(placed.axes.y, placed.axes.z));
  // A nucleosome near enough for its mesh is drawn by vsNucleosome instead.
  if (!placed.shown || placed.detail < 1.0 || placed.distance < NEAR_REACH * reach) {
    return out;
  }
  let distance = placed.distance;
  let centre = placed.centre;
  // The square at the centre's depth that holds the silhouette of a sphere of that reach.
  let half = reach * distance / sqrt(distance * distance - reach * reach);
  let forward = (placed.camera - centre) / distance;
  let helper = select(vec3<f32>(0.0, 1.0, 0.0), vec3<f32>(1.0, 0.0, 0.0), abs(forward.y) > 0.9);
  let right = normalize(cross(helper, forward));
  let up = cross(forward, right);
  let corner = quadCorner(vertexIndex);
  let position = centre + (corner.x * right + corner.y * up) * half;
  let inverse = vec4<f32>(-placed.rotation.xyz, placed.rotation.w);
  out.clip = tiles[item.tile].clipFromTile * vec4<f32>(position, 1.0);
  out.origin = rotateByQuat(inverse, position - centre) / placed.axes;
  out.direction = rotateByQuat(inverse, position - placed.camera) / placed.axes;
  out.centreNm = vec4<f32>(centre, placed.empty);
  out.rotation = placed.rotation;
  out.axes = vec4<f32>(placed.axes, placed.detail);
  out.tileKind = placed.tileKind;
  return out;
}

// Whether a nucleosome is drawn at full size (its linker DNA is drawn only between two such): kept
// by the thinning, the seen depth, the envelope and the cut, and not round the camera. The far
// thinning by place (rimKeep) is left out: it starts past the full-detail distance, under haze.
fn nucleosomeShown(tile: u32, index: u32) -> bool {
  let centre = itemCentre(index);
  let distance = length(tiles[tile].cameraNm - centre);
  let level = chromatinLevel(distance, index / CHUNK_ITEMS, index % CHUNK_ITEMS, 1.0);
  return level.cover >= FULL_COVER && level.rounding < LINKER_LAST_ROUNDING &&
    distance >= NEAR_REACH * NUCLEOSOME_REACH_NM && seenAt(distance, emptyAt(tile, centre)) &&
    kept(tile, centre);
}

// A near nucleosome as one mesh with its incoming linker DNA (nucleosome.wesl), one instance per
// item of the near chunks (planChromatinDraw's `nearDraw`, every item of a chunk), the mesh vertex
// its vertex index. Poses come straight from the item words, so both nucleosomes of a linker build
// its joint rings from the same numbers.
@vertex
fn vsNucleosome(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> ChromatinNucleosomeOut {
  var out: ChromatinNucleosomeOut;
  out.clip = DROPPED;
  let item = chromatinItemAt(NEAR_DRAW_CODE * CORNERS, instanceIndex);
  let placed = placeItem(item);
  if (!placed.shown || placed.detail >= 1.0 || placed.distance < NEAR_REACH * NUCLEOSOME_REACH_NM) {
    return out;
  }
  let rotation = itemRotation(item.index);
  let linkerEnd = LINKER_RINGS * TUBE_SIDES;
  let wrapEnd = linkerEnd + WRAP_RINGS * TUBE_SIDES;
  let coreEnd = wrapEnd + CORE_RINGS * CORE_SIDES;
  var vertex: NucleosomeVertex;
  if (vertexIndex < linkerEnd) {
    let prev = itemPrev(item.index);
    if (!itemHasIncoming(item.index) || !nucleosomeShown(item.tile, prev)) {
      return out;
    }
    vertex = linkerVertex(itemCentre(prev), itemRotation(prev), placed.centre, rotation,
      itemLinkerNm(item.index), vertexIndex / TUBE_SIDES, vertexIndex % TUBE_SIDES);
  } else if (vertexIndex < wrapEnd) {
    let onWrap = vertexIndex - linkerEnd;
    vertex = wrapVertex(placed.centre, rotation, onWrap / TUBE_SIDES, onWrap % TUBE_SIDES);
  } else if (vertexIndex < coreEnd) {
    let core = coreVertex(vertexIndex - wrapEnd);
    vertex = NucleosomeVertex(placed.centre + rotateByQuat(rotation, core.position), rotateByQuat(rotation, core.normal), 0.0);
  } else {
    // Both wrap ends always close: whatever drops a neighbour (the cut, the envelope, the camera, a
    // chain end at a cube face), an end it leaves bare is round, and the next nucleosome, which
    // would join the exit, is not known here. A joined end's cap lies inside the linker.
    let onCaps = vertexIndex - coreEnd;
    vertex = capVertex(placed.centre, rotation, onCaps / (TUBE_SIDES + 1u), onCaps % (TUBE_SIDES + 1u));
  }
  out.clip = tiles[item.tile].clipFromTile * vec4<f32>(vertex.position, 1.0);
  out.positionNm = vec4<f32>(vertex.position, placed.empty);
  out.normalNm = vertex.normal;
  out.dna = vertex.dna;
  out.tileKind = placed.tileKind;
  return out;
}

// Linker DNA into a nucleosome past the mesh's reach, as a ribbon from the previous nucleosome's
// exit to this one's entry; nearer, vsNucleosome draws it as tube.
@vertex
fn vsLinker(
  @builtin(vertex_index) vertexIndex: u32,
  @builtin(instance_index) instanceIndex: u32,
) -> ChromatinLinkerOut {
  var out: ChromatinLinkerOut;
  out.clip = DROPPED;
  let item = chromatinItemAt(vertexIndex, instanceIndex);
  if (itemKind(item.index) == EMPTY_KIND || !itemHasIncoming(item.index)) {
    return out;
  }
  let centre = itemCentre(item.index);
  let camera = tiles[item.tile].cameraNm;
  let prev = itemPrev(item.index);
  if (length(camera - centre) < DETAIL_FAR_NM || !nucleosomeShown(item.tile, item.index) ||
      !nucleosomeShown(item.tile, prev)) {
    return out;
  }
  let start = itemCentre(prev) + rotateByQuat(itemRotation(prev), frame.exitNm.xyz);
  let end = centre + rotateByQuat(itemRotation(item.index), frame.entryNm.xyz);
  let along = end - start;
  let toCamera = camera - 0.5 * (start + end);
  let sideways = cross(along, toCamera);
  if (dot(sideways, sideways) == 0.0) {
    return out;
  }
  let side = normalize(sideways);
  let corner = quadCorner(vertexIndex);
  let position = select(start, end, corner.x > 0.0) + side * corner.y * LINKER_RADIUS_NM;
  out.clip = tiles[item.tile].clipFromTile * vec4<f32>(position, 1.0);
  out.positionNm = vec4<f32>(position, emptyAt(item.tile, centre));
  out.across = corner.y;
  out.side = side;
  out.facing = normalize(cross(side, along)) * sign(dot(cross(side, along), toCamera));
  out.tile = item.tile;
  return out;
}
