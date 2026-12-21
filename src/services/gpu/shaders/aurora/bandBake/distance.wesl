// aurora/bandBake/distance.wesl — one stage's distance field from the curtain lines' points:
// per band cell, how far the nearest line is, on which side, and that line's label there. A
// jump flood (Rong & Tan 2006, the aurora paper's section 3.3) finds each cell's nearest point;
// the distance is then measured to the segments around it, so it is exact to the polyline and a
// sheet a fraction of a cell thick can be drawn from it. Periodic along x.

const WORKGROUP: u32 = 8u;
const LINE_WORKGROUP: u32 = 64u;
const TAU: f32 = 6.283185307179586;
// A cell's seed is a key: how near its centre the point lies in the top bits, the point's
// number plus one below, so the largest key is the nearest point and 0 is "no point".
const POINT_BITS: u32 = 23u;
const POINT_MASK: u32 = 0x7fffffu;
const NEARNESS_STEPS: f32 = 511.0;
// The flooded point need not be the polyline's nearest: segments are tried along the line
// either way until this far from it, cells, or this many of them.
const SEARCH_CELLS: f32 = 1.5;
const SEARCH_SEGMENTS: i32 = 48;
// The fine fluid pulls neighbouring points apart where it tears a line: a segment longer than
// this, cells, is no line.
const TORN_CELLS: f32 = 3.0;

struct Grid {
  // Cells.
  size: vec2<u32>,
  // floodNearest: the jump, cells. measureLines: the stage written.
  index: u32,
  // Distances stop here, cells: a cell with no line this near holds it.
  reachCells: f32,
  cellKm: f32,
  // The labels are stored as a phase of the fine strip's periodic length.
  pleatKm: f32,
}

@group(0) @binding(0) var<uniform> grid: Grid;
@group(0) @binding(1) var<storage, read> points: array<vec2<f32>>;
// x label (km along the line as seeded), y brightness, z glow (cells), w link: 1 a segment
// runs on to the next point, 0 the line ends here, -1 padding.
@group(0) @binding(2) var<storage, read> attributes: array<vec4<f32>>;
@group(0) @binding(3) var<storage, read_write> seeds: array<atomic<u32>>;
@group(0) @binding(4) var<storage, read> nearestIn: array<u32>;
@group(0) @binding(5) var<storage, read_write> nearestOut: array<u32>;
@group(0) @binding(6) var fieldOut: texture_storage_3d<rgba16float, write>;

@compute @workgroup_size(LINE_WORKGROUP)
fn seedNearest(@builtin(global_invocation_id) invocation: vec3<u32>) {
  if (invocation.x >= arrayLength(&points) || attributes[invocation.x].w < -0.5) {
    return;
  }
  let place = points[invocation.x];
  let cell = floor(place);
  if (cell.y < 0.0 || cell.y >= f32(grid.size.y)) {
    return;
  }
  let width = i32(grid.size.x);
  let col = u32(((i32(cell.x) % width) + width) % width);
  let nearness = u32((1.0 - min(length(place - cell - 0.5) / 0.7072, 1.0)) * NEARNESS_STEPS);
  atomicMax(&seeds[u32(cell.y) * grid.size.x + col], (nearness << POINT_BITS) | (invocation.x + 1u));
}

fn outside(cell: vec3<u32>) -> bool {
  return cell.x >= grid.size.x || cell.y >= grid.size.y;
}

// 'toCentre' takes a point to the cell's centre by the short way round.
fn toCentre(point: vec2<f32>, centre: vec2<f32>) -> vec2<f32> {
  var offset = centre - point;
  offset.x -= f32(grid.size.x) * round(offset.x / f32(grid.size.x));
  return offset;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn floodNearest(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let size = vec2<i32>(grid.size);
  let jump = i32(grid.index);
  let centre = vec2<f32>(cell.xy) + 0.5;
  var best = 0u;
  var bestSquared = 1e30;
  for (var stepRow = -1; stepRow <= 1; stepRow += 1) {
    let row = i32(cell.y) + stepRow * jump;
    if (row < 0 || row >= size.y) {
      continue;
    }
    for (var stepCol = -1; stepCol <= 1; stepCol += 1) {
      let col = (((i32(cell.x) + stepCol * jump) % size.x) + size.x) % size.x;
      let seed = nearestIn[row * size.x + col] & POINT_MASK;
      if (seed == 0u) {
        continue;
      }
      let offset = toCentre(points[seed - 1u], centre);
      let squared = dot(offset, offset);
      if (squared < bestSquared) {
        bestSquared = squared;
        best = seed;
      }
    }
  }
  nearestOut[cell.y * grid.size.x + cell.x] = best;
}

struct Hit {
  distance: f32,
  // From the nearest point of the line to the measured one.
  away: vec2<f32>,
  // +1 on the line's left, looking along it.
  side: f32,
  labelKm: f32,
}

// 'point' is in the copy of the tile the segment lies in.
fn segmentHit(first: u32, point: vec2<f32>) -> Hit {
  let start = points[first];
  let span = points[first + 1u] - start;
  let offset = point - start;
  let lengthSquared = dot(span, span);
  var along = 0.0;
  if (lengthSquared > 0.0) {
    along = clamp(dot(offset, span) / lengthSquared, 0.0, 1.0);
  }
  var hit: Hit;
  hit.away = offset - span * along;
  hit.distance = select(length(hit.away), 1e30, lengthSquared > TORN_CELLS * TORN_CELLS);
  hit.side = select(-1.0, 1.0, span.x * offset.y - span.y * offset.x >= 0.0);
  hit.labelKm = mix(attributes[first].x, attributes[first + 1u].x, along);
  return hit;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn measureLines(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let centre = vec2<f32>(cell.xy) + 0.5;
  let seed = nearestIn[cell.y * grid.size.x + cell.x] & POINT_MASK;
  var best: Hit;
  best.distance = 1e30;
  best.away = vec2<f32>(0.0);
  best.side = 1.0;
  best.labelKm = 0.0;
  if (seed > 0u) {
    let anchorIndex = i32(seed) - 1;
    let anchor = points[u32(anchorIndex)];
    let point = anchor + toCentre(anchor, centre);
    let last = i32(arrayLength(&points)) - 1;
    for (var walked = 0; walked < SEARCH_SEGMENTS; walked += 1) {
      let first = anchorIndex + walked;
      if (first >= last || attributes[first].w < 0.5) {
        break;
      }
      let hit = segmentHit(u32(first), point);
      if (hit.distance < best.distance) {
        best = hit;
      }
      if (distance(points[u32(first) + 1u], anchor) > SEARCH_CELLS) {
        break;
      }
    }
    for (var walked = 1; walked <= SEARCH_SEGMENTS; walked += 1) {
      let first = anchorIndex - walked;
      if (first < 0 || attributes[first].w < 0.5) {
        break;
      }
      let hit = segmentHit(u32(first), point);
      if (hit.distance < best.distance) {
        best = hit;
      }
      if (distance(points[u32(first)], anchor) > SEARCH_CELLS) {
        break;
      }
    }
  }
  let unsignedKm = min(best.distance, grid.reachCells) * grid.cellKm;
  let phase = TAU * best.labelKm / grid.pleatKm;
  textureStore(
    fieldOut,
    vec3<u32>(cell.xy, grid.index),
    vec4<f32>(best.side * unsignedKm, unsignedKm, cos(phase), sin(phase)),
  );
}
