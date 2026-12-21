// aurora/bandBake/pressure.wesl — the flow's pressure solve as a multigrid V-cycle, the aurora
// paper's choice (section 2): damped Jacobi smoothing on each level, the leftover handed down
// to a grid of half the resolution and its answer handed back up. A level is one buffer of
// cells, x the pressure and y the right-hand side, so a smoothing pass carries both along.
// The equation per cell: the sum over its neighbours of (their pressure - its own) = y, with
// x periodic and no neighbour past a wall.

const WORKGROUP: u32 = 8u;
const DAMPING: f32 = 0.8;

struct Level {
  // Of the level being written.
  size: vec2<u32>,
}

@group(0) @binding(0) var<uniform> level: Level;
@group(0) @binding(1) var<storage, read> source: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> result: array<vec2<f32>>;
// restrictResidual: the finer level. prolongCorrection: the coarser one.
@group(0) @binding(3) var<storage, read> other: array<vec2<f32>>;

fn wrapped(col: i32, width: i32) -> i32 {
  return ((col % width) + width) % width;
}

fn outside(cell: vec3<u32>) -> bool {
  return cell.x >= level.size.x || cell.y >= level.size.y;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn smoothPressure(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let size = vec2<i32>(level.size);
  let col = i32(cell.x);
  let row = i32(cell.y);
  let here = source[row * size.x + col];
  var sum = source[row * size.x + wrapped(col - 1, size.x)].x
    + source[row * size.x + wrapped(col + 1, size.x)].x;
  var count = 2.0;
  if (row > 0) {
    sum += source[(row - 1) * size.x + col].x;
    count += 1.0;
  }
  if (row < size.y - 1) {
    sum += source[(row + 1) * size.x + col].x;
    count += 1.0;
  }
  result[row * size.x + col] = vec2<f32>(mix(here.x, (sum - here.y) / count, DAMPING), here.y);
}

// What the finer level's pressure still leaves of its right-hand side, at one of its cells.
fn fineResidual(col: i32, row: i32) -> f32 {
  let size = vec2<i32>(level.size) * 2;
  let here = other[row * size.x + col];
  var laplacian = other[row * size.x + wrapped(col - 1, size.x)].x
    + other[row * size.x + wrapped(col + 1, size.x)].x - 2.0 * here.x;
  if (row > 0) {
    laplacian += other[(row - 1) * size.x + col].x - here.x;
  }
  if (row < size.y - 1) {
    laplacian += other[(row + 1) * size.x + col].x - here.x;
  }
  return here.y - laplacian;
}

// The coarse right-hand side is the mean residual of a cell's four children, times 4 because
// the coarse cell is twice as wide: that is their sum. The coarse pressure starts at 0.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn restrictResidual(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let col = i32(cell.x) * 2;
  let row = i32(cell.y) * 2;
  let residual = fineResidual(col, row) + fineResidual(col + 1, row)
    + fineResidual(col, row + 1) + fineResidual(col + 1, row + 1);
  result[cell.y * level.size.x + cell.x] = vec2<f32>(0.0, residual);
}

fn coarsePressure(col: i32, row: i32) -> f32 {
  let size = vec2<i32>(level.size) / 2;
  return other[clamp(row, 0, size.y - 1) * size.x + wrapped(col, size.x)].x;
}

// Adds the coarser level's answer, read bilinearly between its cell centres.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn prolongCorrection(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let place = (vec2<f32>(cell.xy) + 0.5) * 0.5 - 0.5;
  let low = floor(place);
  let weight = place - low;
  let col = i32(low.x);
  let row = i32(low.y);
  let correction = mix(
    mix(coarsePressure(col, row), coarsePressure(col + 1, row), weight.x),
    mix(coarsePressure(col, row + 1), coarsePressure(col + 1, row + 1), weight.x),
    weight.y,
  );
  let index = cell.y * level.size.x + cell.x;
  result[index] = source[index] + vec2<f32>(correction, 0.0);
}
