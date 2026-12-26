// aurora/bandBake/flow.wesl — the band's flow, one solver step
// at a time (Stam 1999, as the aurora paper's section 2): semi-Lagrangian advection here, the
// pressure solve in pressure.wesl. The grid is staggered: a cell's 'x' is the along-band velocity
// on its low-x face, its 'y' the across-band velocity on its low-y face. Periodic along x, a wall
// at either side in y (row 0's 'y' and the row past the last are the walls, always 0). Lengths
// are cells and velocities cells per step, so there is no time step.

import package::aurora::io::FINE_CELLS;
import package::aurora::io::MAX_VORTICES;
import package::aurora::bandBake::io::WORKGROUP;
import package::aurora::bandBake::io::wrapped;
import package::aurora::bandBake::io::outside;

struct Flow {
  size: vec2<u32>,
  vortexCount: u32,
  // Cells per step far from the band's middle, and how wide the turn between the two sides is.
  shearSpeed: f32,
  shearCells: f32,
  // xy centre, z core radius (cells), w peak swirl speed (cells per step, signed).
  vortices: array<vec4<f32>, MAX_VORTICES>,
}

@group(0) @binding(0) var<uniform> flow: Flow;
@group(0) @binding(1) var<storage, read> velocityIn: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read_write> velocityOut: array<vec2<f32>>;
// x pressure, y its right-hand side (pressure.wesl).
@group(0) @binding(3) var<storage, read> pressureIn: array<vec2<f32>>;
@group(0) @binding(4) var<storage, read_write> pressureOut: array<vec2<f32>>;

fn cellIndex(col: i32, row: i32) -> u32 {
  return u32(row) * flow.size.x + u32(wrapped(col, i32(flow.size.x)));
}

fn alongCell(col: i32, row: i32) -> f32 {
  return velocityIn[cellIndex(col, row)].x;
}

// The row past the last is the far wall.
fn acrossCell(col: i32, row: i32) -> f32 {
  if (row >= i32(flow.size.y)) {
    return 0.0;
  }
  return velocityIn[cellIndex(col, row)].y;
}

// Bilinear reads at a point in cells, each from its own sample points.
fn alongAt(place: vec2<f32>) -> f32 {
  let rows = f32(flow.size.y);
  let gridAcross = clamp(place.y - 0.5, 0.0, rows - 1.0);
  let col = floor(place.x);
  let row = min(floor(gridAcross), rows - 2.0);
  let weight = vec2<f32>(place.x - col, gridAcross - row);
  let low = mix(alongCell(i32(col), i32(row)), alongCell(i32(col) + 1, i32(row)), weight.x);
  let high = mix(alongCell(i32(col), i32(row) + 1), alongCell(i32(col) + 1, i32(row) + 1), weight.x);
  return mix(low, high, weight.y);
}

fn acrossAt(place: vec2<f32>) -> f32 {
  let rows = f32(flow.size.y);
  let gridAlong = place.x - 0.5;
  let gridAcross = clamp(place.y, 0.0, rows);
  let col = floor(gridAlong);
  let row = min(floor(gridAcross), rows - 1.0);
  let weight = vec2<f32>(gridAlong - col, gridAcross - row);
  let low = mix(acrossCell(i32(col), i32(row)), acrossCell(i32(col) + 1, i32(row)), weight.x);
  let high = mix(acrossCell(i32(col), i32(row) + 1), acrossCell(i32(col) + 1, i32(row) + 1), weight.x);
  return mix(low, high, weight.y);
}

// The flow before it runs: a weak shear across the band and the vortices on the folding lines.
// Each vortex is shielded (its swirl dies off as a Gaussian), so a line a few cores away stays
// straight.
fn seededVelocity(place: vec2<f32>) -> vec2<f32> {
  let width = f32(flow.size.x);
  var velocity = vec2<f32>(
    flow.shearSpeed * tanh((place.y - 0.5 * f32(flow.size.y)) / flow.shearCells),
    0.0,
  );
  for (var index = 0u; index < flow.vortexCount; index += 1u) {
    let vortex = flow.vortices[index];
    var offset = place - vortex.xy;
    // The nearest copy round the periodic axis; the swirl is gone long before the next one.
    offset.x -= width * round(offset.x / width);
    let swirl = (vortex.w / vortex.z) * exp(0.5 - dot(offset, offset) / (2.0 * vortex.z * vortex.z));
    velocity += vec2<f32>(-offset.y, offset.x) * swirl;
  }
  return velocity;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn seedFlow(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, flow.size)) {
    return;
  }
  let corner = vec2<f32>(cell.xy);
  let along = seededVelocity(corner + vec2<f32>(0.0, 0.5)).x;
  let across = seededVelocity(corner + vec2<f32>(0.5, 0.0)).y;
  velocityOut[cell.y * flow.size.x + cell.x] = vec2<f32>(along, select(0.0, across, cell.y > 0u));
}

// Each component is traced back from its own sample point. No viscosity term: the
// interpolation already diffuses.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn advectFlow(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, flow.size)) {
    return;
  }
  let index = cell.y * flow.size.x + cell.x;
  let here = velocityIn[index];
  let corner = vec2<f32>(cell.xy);
  let alongFace = corner + vec2<f32>(0.0, 0.5);
  let acrossFace = corner + vec2<f32>(0.5, 0.0);
  let along = alongAt(alongFace - vec2<f32>(here.x, acrossAt(alongFace)));
  let across = acrossAt(acrossFace - vec2<f32>(alongAt(acrossFace), here.y));
  velocityOut[index] = vec2<f32>(along, select(0.0, across, cell.y > 0u));
}

// What flows out of each cell: the pressure solve's right-hand side, with the pressure at 0.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn divergenceOf(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, flow.size)) {
    return;
  }
  let col = i32(cell.x);
  let row = i32(cell.y);
  let divergence = alongCell(col + 1, row) - alongCell(col, row)
    + acrossCell(col, row + 1) - acrossCell(col, row);
  pressureOut[cell.y * flow.size.x + cell.x] = vec2<f32>(0.0, divergence);
}

// On the staggered grid the pressure's face differences are its Laplacian's own gradient, so
// taking them off leaves exactly the divergence the solve has not removed.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn projectFlow(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, flow.size)) {
    return;
  }
  let col = i32(cell.x);
  let row = i32(cell.y);
  let index = cell.y * flow.size.x + cell.x;
  let pressure = pressureIn[index].x;
  var velocity = velocityIn[index];
  velocity.x -= pressure - pressureIn[cellIndex(col - 1, row)].x;
  if (row > 0) {
    velocity.y -= pressure - pressureIn[cellIndex(col, row - 1)].x;
  }
  velocityOut[index] = velocity;
}

// The flow on the fine fluid's grid (fineFluid.wesl), in its cells per step of this solver: what
// that fluid, its dye and the line points ride on. 'velocityOut' is that grid's size.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn spreadFlow(@builtin(global_invocation_id) cell: vec3<u32>) {
  let fineSize = flow.size * u32(FINE_CELLS);
  if (outside(cell.xy, fineSize)) {
    return;
  }
  let corner = vec2<f32>(cell.xy) / FINE_CELLS;
  let along = alongAt(corner + vec2<f32>(0.0, 0.5 / FINE_CELLS));
  let across = acrossAt(corner + vec2<f32>(0.5 / FINE_CELLS, 0.0));
  velocityOut[cell.y * fineSize.x + cell.x] = FINE_CELLS * vec2<f32>(along, select(0.0, across, cell.y > 0u));
}
