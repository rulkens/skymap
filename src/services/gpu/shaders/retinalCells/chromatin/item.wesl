// retinalCells/chromatin/item.wesl — which item a vertex draws, what it holds, and how far it has thinned.
// A draw's family and level ride in baseVertex (code = vertex_index / CORNERS), its entries in
// firstInstance (planChromatinDraw): below WHOLE_TILE_FIRST an entry is one chunk of one tile drawing
// 2^code items, from it on an entry is a whole tile at level code − WHOLE_TILE_ZERO
// (2^level items a chunk, or under one: the first chunks by thinning offset). Constants mirror
// chromatinLod.constants.ts and chromatinCube.constants.ts.

import package::retinalCells::chromatin::io::chunks;
import package::retinalCells::chromatin::io::entries;
import package::retinalCells::chromatin::io::frame;
import package::retinalCells::chromatin::io::items;
import package::retinalCells::chromatin::io::sparse;

const CORNERS: u32 = 4u;
const WHOLE_TILE_FIRST: u32 = 16u;
const WHOLE_TILE_ZERO: u32 = 32u;
const ENTRY_CHUNK_BITS: u32 = 16u;
const ITEM_WORDS: u32 = 10u;
const CHUNK_ITEMS: u32 = 64u;
const EMPTY_KIND: u32 = 255u;
const HAS_INCOMING: u32 = 256u;
const PREV_BITS: u32 = 17u;
const LINKER_BP_SHIFT: u32 = 24u;
const NM_PER_BP: f32 = 0.34;
const FADE_SHARE: f32 = 0.25;

struct ChromatinItem {
  tile: u32,
  chunk: u32,
  // Its place in the chunk's shuffle: the first `kept` of a chunk stay.
  rank: u32,
  index: u32,
};

// How far an item has thinned at its distance: the share of its size it keeps (0 drops it), the
// factor it has grown by, and how far its shape has rounded to a sphere.
struct ChromatinLevel {
  cover: f32,
  growth: f32,
  rounding: f32,
};

fn chromatinItemAt(vertexIndex: u32, instanceIndex: u32) -> ChromatinItem {
  let code = vertexIndex / CORNERS;
  var item: ChromatinItem;
  if (code < WHOLE_TILE_FIRST) {
    let perChunk = 1u << code;
    let entry = entries[instanceIndex / perChunk];
    item.tile = entry >> ENTRY_CHUNK_BITS;
    item.chunk = entry & ((1u << ENTRY_CHUNK_BITS) - 1u);
    item.rank = instanceIndex % perChunk;
  } else {
    let level = i32(code) - i32(WHOLE_TILE_ZERO);
    var perTile: u32;
    if (level >= 0) {
      perTile = frame.chunkCount << u32(level);
    } else {
      let shift = u32(-level);
      perTile = (frame.chunkCount + (1u << shift) - 1u) >> shift;
    }
    item.tile = entries[instanceIndex / perTile];
    let within = instanceIndex % perTile;
    if (level >= 0) {
      let perChunk = 1u << u32(level);
      item.chunk = within / perChunk;
      item.rank = within % perChunk;
    } else {
      item.chunk = sparse[within];
      item.rank = 0u;
    }
  }
  item.index = item.chunk * CHUNK_ITEMS + item.rank;
  return item;
}

fn itemCentre(index: u32) -> vec3<f32> {
  let base = index * ITEM_WORDS;
  return vec3<f32>(bitcast<f32>(items[base]), bitcast<f32>(items[base + 1u]), bitcast<f32>(items[base + 2u]));
}

fn itemKind(index: u32) -> u32 {
  return items[index * ITEM_WORDS + 3u] & 255u;
}

fn itemHasIncoming(index: u32) -> bool {
  return (items[index * ITEM_WORDS + 3u] & HAS_INCOMING) != 0u;
}

// The nucleosome before it on the chain, by item index (a slot of the same cube, so the same tile).
fn itemPrev(index: u32) -> u32 {
  return items[index * ITEM_WORDS + 6u] & ((1u << PREV_BITS) - 1u);
}

// Its incoming linker's length, nm: the Hermite tangents' length too (chromatin/growChain.py's Lnm).
fn itemLinkerNm(index: u32) -> f32 {
  return NM_PER_BP * f32((items[index * ITEM_WORDS + 6u] >> LINKER_BP_SHIFT) + 1u);
}

// Item frame to tile frame, unit, x y z w.
fn itemRotation(index: u32) -> vec4<f32> {
  let base = index * ITEM_WORDS;
  return normalize(vec4<f32>(unpack2x16snorm(items[base + 4u]), unpack2x16snorm(items[base + 5u])));
}

// The chromatin volume fraction within 30 nm, as stored (unorm over 0-0.6).
fn itemNearFraction(index: u32) -> u32 {
  return (items[index * ITEM_WORDS + 3u] >> 16u) & 255u;
}

// The far shape: its frame (long, middle, short axis), unit, x y z w.
fn itemFarRotation(index: u32) -> vec4<f32> {
  let base = index * ITEM_WORDS;
  return normalize(vec4<f32>(unpack2x16snorm(items[base + 7u]), unpack2x16snorm(items[base + 8u])));
}

// Its axes over the long one (x y z), and the volume fraction within 74 nm (w, unorm over 0-0.6).
fn itemFarShape(index: u32) -> vec4<f32> {
  let packed = unpack4x8unorm(items[index * ITEM_WORDS + 9u]);
  return vec4<f32>(1.0, packed.x, packed.y, packed.z);
}

fn rotateByQuat(rotation: vec4<f32>, vector: vec3<f32>) -> vec3<f32> {
  return vector + 2.0 * cross(rotation.xyz, cross(rotation.xyz, vector) + rotation.w * vector);
}

// `farKeep` thins the far chromatin by place (rimKeep); it takes hold over the first doubling.
fn chromatinLevel(distanceNm: f32, chunk: u32, rank: u32, farKeep: f32) -> ChromatinLevel {
  let ratio = max(distanceNm / frame.fullDetailNm, 1.0);
  let level = log2(ratio);
  // The share kept is widened by the fade's quarter (planChromatinDraw's keptShare), so the fade
  // ends where the full-detail chunk ends: closer than fullDetailNm every nucleosome is full size.
  let kept = f32(CHUNK_ITEMS) / ((1.0 - FADE_SHARE) * ratio * ratio) * mix(1.0, farKeep, saturate(level));
  let offset = chunks[2u * chunk].w;
  // Farther off an item shrinks away over the last quarter of the share it is kept in, so few shrink
  // at once; on the approach all shrink alike, opaque, so the draw needs no sorting.
  let cover = saturate((kept - f32(rank) - offset) / (FADE_SHARE * kept)) * frame.reveal;
  return ChromatinLevel(cover, exp2(min(level, frame.growthCapLevels)), saturate(level));
}

// The quad's corner for a vertex, counter-clockwise from (-1, -1); an index buffer makes the two
// triangles, so each corner runs once.
fn quadCorner(vertexIndex: u32) -> vec2<f32> {
  let corner = vertexIndex % CORNERS;
  return vec2<f32>(select(-1.0, 1.0, corner == 1u || corner == 2u), select(-1.0, 1.0, corner >= 2u));
}
