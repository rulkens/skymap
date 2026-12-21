// aurora/bandBake/fineFluid.wesl — the fine fluid: a second Stam solve on a grid FINE_CELLS
// finer than the band's flow, which it rides on. It starts as a shear layer along every curtain
// line (the paper's Kelvin-Helmholtz drive: the flow one way on one side of the sheet, the other
// way on the other) with a little seeded noise, and rolls up by itself. Each step it carries
// its own velocity, a wide band of dye laid along the lines, and the line points; the dye is
// the footprint the march lights. Same staggered grid as flow.wesl, whose divergence and
// projection it uses; lengths are fine cells and velocities fine cells per step.
//
// Velocity and dye are carried by MacCormack's scheme (Selle et al. 2008): plain semi-Lagrangian
// resampling blurs a little every step, and over the hundreds of steps here it thickens a
// shear layer until it no longer rolls up and wears a filament of dye away.

import package::aurora::io::FOOTPRINT_TOP;
import package::aurora::io::VORTICITY_TOP;

const WORKGROUP: u32 = 8u;
const LINE_WORKGROUP: u32 = 64u;
// The seeded noise is smooth over this many cells: within the range of eddies that grow.
const NOISE_CELLS: f32 = 8.0;
// Which buffer a staggered read is from.
const CARRIER: u32 = 0u;
const VELOCITY: u32 = 1u;

struct Fine {
  size: vec2<u32>,
  // Fine cells per band cell.
  scale: f32,
  // Band solver steps per fine step.
  backgroundStep: f32,
  // Half the jump across a sheet, and how wide the turn between its sides is.
  shearSpeed: f32,
  shearCells: f32,
  // The noise's size over the shear's.
  perturbation: f32,
  seed: u32,
  cellKm: f32,
  // The band field's first stage, as a texture coordinate.
  firstStage: f32,
}

struct Kept {
  // The stage a snapshot is written as.
  stage: u32,
}

@group(0) @binding(0) var<uniform> fine: Fine;
// What everything is carried by: the fine velocity plus the band's flow.
@group(0) @binding(1) var<storage, read> carrier: array<vec2<f32>>;
@group(0) @binding(2) var<storage, read> velocityIn: array<vec2<f32>>;
@group(0) @binding(3) var<storage, read_write> velocityOut: array<vec2<f32>>;
// Dye per cell, at its centre.
@group(0) @binding(4) var<storage, read> dyeIn: array<f32>;
@group(0) @binding(5) var<storage, read_write> dyeOut: array<f32>;
// correctDye: the dye carried a step on, and that carried back again. seedShear: where the
// shear is and how strong (the strokes drawn wide).
@group(0) @binding(6) var<storage, read> carried: array<f32>;
@group(0) @binding(7) var<storage, read> returned: array<f32>;
// The line points, in band cells.
@group(0) @binding(8) var<storage, read> pointsIn: array<vec2<f32>>;
@group(0) @binding(9) var<storage, read_write> pointsOut: array<vec2<f32>>;
// flow.wesl's spreadFlow: the band's flow on this grid, fine cells per band step.
@group(0) @binding(10) var<storage, read> background: array<vec2<f32>>;
// The lines' strokes at this grid's size (vertexFootprint.wesl).
@group(0) @binding(11) var strokes: texture_2d<f32>;
// correctVelocity: the velocity carried a step on, and that carried back again.
@group(0) @binding(16) var<storage, read> carriedFlow: array<vec2<f32>>;
@group(0) @binding(17) var<storage, read> returnedFlow: array<vec2<f32>>;
// AuroraBand.field, and a bilinear sampler repeating round the tile.
@group(0) @binding(12) var bandField: texture_3d<f32>;
@group(0) @binding(13) var tileSampler: sampler;
// Per stage and cell: the dye over FOOTPRINT_TOP in the low 16 bits, the vorticity coded as
// the footprint texture holds it in the high.
@group(0) @binding(14) var<storage, read_write> snapshots: array<u32>;
@group(0) @binding(15) var<uniform> kept: Kept;

fn cellIndex(col: i32, row: i32) -> u32 {
  let width = i32(fine.size.x);
  return u32(row) * fine.size.x + u32(((col % width) + width) % width);
}

fn faces(source: u32, col: i32, row: i32) -> vec2<f32> {
  let index = cellIndex(col, row);
  if (source == CARRIER) {
    return carrier[index];
  }
  return velocityIn[index];
}

fn alongAt(source: u32, place: vec2<f32>) -> f32 {
  let rows = f32(fine.size.y);
  let gridAcross = clamp(place.y - 0.5, 0.0, rows - 1.0);
  let col = i32(floor(place.x));
  let row = i32(min(floor(gridAcross), rows - 2.0));
  let weight = vec2<f32>(place.x - floor(place.x), gridAcross - f32(row));
  let low = mix(faces(source, col, row).x, faces(source, col + 1, row).x, weight.x);
  let high = mix(faces(source, col, row + 1).x, faces(source, col + 1, row + 1).x, weight.x);
  return mix(low, high, weight.y);
}

// The row past the last is the far wall.
fn acrossFace(source: u32, col: i32, row: i32) -> f32 {
  if (row >= i32(fine.size.y)) {
    return 0.0;
  }
  return faces(source, col, row).y;
}

fn acrossAt(source: u32, place: vec2<f32>) -> f32 {
  let rows = f32(fine.size.y);
  let gridAlong = place.x - 0.5;
  let gridAcross = clamp(place.y, 0.0, rows);
  let col = i32(floor(gridAlong));
  let row = i32(min(floor(gridAcross), rows - 1.0));
  let weight = vec2<f32>(gridAlong - floor(gridAlong), gridAcross - f32(row));
  let low = mix(acrossFace(source, col, row), acrossFace(source, col + 1, row), weight.x);
  let high = mix(acrossFace(source, col, row + 1), acrossFace(source, col + 1, row + 1), weight.x);
  return mix(low, high, weight.y);
}

fn carrierAt(place: vec2<f32>) -> vec2<f32> {
  return vec2<f32>(alongAt(CARRIER, place), acrossAt(CARRIER, place));
}

fn dyeCell(col: i32, row: i32) -> f32 {
  return dyeIn[cellIndex(col, clamp(row, 0, i32(fine.size.y) - 1))];
}

fn dyeAt(place: vec2<f32>) -> f32 {
  let grid = place - 0.5;
  let corner = floor(grid);
  let weight = grid - corner;
  let col = i32(corner.x);
  let row = i32(corner.y);
  return mix(
    mix(dyeCell(col, row), dyeCell(col + 1, row), weight.x),
    mix(dyeCell(col, row + 1), dyeCell(col + 1, row + 1), weight.x),
    weight.y,
  );
}

fn outside(cell: vec3<u32>) -> bool {
  return cell.x >= fine.size.x || cell.y >= fine.size.y;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn seedDye(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  dyeOut[cell.y * fine.size.x + cell.x] = min(textureLoad(strokes, cell.xy, 0).r, FOOTPRINT_TOP);
}

// -1..1 from a lattice point, the seed and which of the two components it is for.
fn latticeNoise(lattice: vec2<i32>, component: u32) -> f32 {
  let period = i32(f32(fine.size.x) / NOISE_CELLS);
  var state = u32(((lattice.x % period) + period) % period) * 0x9e3779b9u
    + u32(lattice.y + 4096) * 0x85ebca6bu + fine.seed * 0xc2b2ae35u + component * 0x27d4eb2fu;
  state = (state ^ (state >> 16u)) * 0x7feb352du;
  state = (state ^ (state >> 15u)) * 0x846ca68bu;
  state = state ^ (state >> 16u);
  return f32(state >> 8u) / 8388607.5 - 1.0;
}

fn noiseAt(place: vec2<f32>, component: u32) -> f32 {
  let grid = place / NOISE_CELLS;
  let corner = floor(grid);
  let weight = smoothstep(vec2<f32>(0.0), vec2<f32>(1.0), grid - corner);
  let lattice = vec2<i32>(corner);
  return mix(
    mix(latticeNoise(lattice, component), latticeNoise(lattice + vec2<i32>(1, 0), component), weight.x),
    mix(latticeNoise(lattice + vec2<i32>(0, 1), component), latticeNoise(lattice + vec2<i32>(1, 1), component), weight.x),
    weight.y,
  );
}

fn fieldAt(place: vec2<f32>) -> vec4<f32> {
  return textureSampleLevel(bandField, tileSampler, vec3<f32>(place / vec2<f32>(fine.size), fine.firstStage), 0.0);
}

// The fluid before it runs, at a point: along the nearest line, one way on its one side and
// the other way on the other, as strong as the line there is bright, so a faint curtain's end
// shears less; plus the noise the roll-ups grow from.
fn seededVelocity(place: vec2<f32>) -> vec2<f32> {
  let field = fieldAt(place);
  // The signed distance's slope, taken a band cell either way: its texels are that size.
  let reach = fine.scale;
  let slope = vec2<f32>(
    fieldAt(place + vec2<f32>(reach, 0.0)).x - fieldAt(place - vec2<f32>(reach, 0.0)).x,
    fieldAt(place + vec2<f32>(0.0, reach)).x - fieldAt(place - vec2<f32>(0.0, reach)).x,
  );
  let steep = length(slope);
  var along = vec2<f32>(0.0);
  if (steep > 1e-5) {
    along = vec2<f32>(-slope.y, slope.x) / steep;
  }
  // Midway between two curtains the interpolated signed distance crosses zero with no sheet
  // there (aurora/fragment.wesl's strandAt): the unsigned one tells.
  let genuine = 1.0 - smoothstep(0.9, 1.6, (field.y - abs(field.x)) / (fine.cellKm * fine.scale));
  let lit = min(textureSampleLevel(strokes, tileSampler, place / vec2<f32>(fine.size), 0.0).r, 1.0);
  // Held to where tanh has flattened: some GPUs return no number for a large argument.
  let shear = tanh(clamp(field.x / (fine.shearCells * fine.cellKm), -8.0, 8.0)) * genuine;
  let noise = vec2<f32>(noiseAt(place, 0u), noiseAt(place, 1u));
  return fine.shearSpeed * lit * (shear * along + fine.perturbation * noise);
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn seedShear(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let corner = vec2<f32>(cell.xy);
  let along = seededVelocity(corner + vec2<f32>(0.0, 0.5)).x;
  let across = seededVelocity(corner + vec2<f32>(0.5, 0.0)).y;
  velocityOut[cell.y * fine.size.x + cell.x] = vec2<f32>(along, select(0.0, across, cell.y > 0u));
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn carrierOf(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let index = cell.y * fine.size.x + cell.x;
  velocityOut[index] = velocityIn[index] + fine.backgroundStep * background[index];
}

// 'velocityIn' carried a step along the carrier ('way' -1) or back against it (1), each
// component from its own sample point.
fn carriedVelocity(cell: vec3<u32>, way: f32) -> vec2<f32> {
  let corner = vec2<f32>(cell.xy);
  let alongFace = corner + vec2<f32>(0.0, 0.5);
  let crossFace = corner + vec2<f32>(0.5, 0.0);
  let along = alongAt(VELOCITY, alongFace + way * carrierAt(alongFace));
  let across = acrossAt(VELOCITY, crossFace + way * carrierAt(crossFace));
  return vec2<f32>(along, select(0.0, across, cell.y > 0u));
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn carryVelocity(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  velocityOut[cell.y * fine.size.x + cell.x] = carriedVelocity(cell, -1.0);
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn returnVelocity(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  velocityOut[cell.y * fine.size.x + cell.x] = carriedVelocity(cell, 1.0);
}

// The least and the most of the four along-band values a read at 'place' blends.
fn alongBounds(place: vec2<f32>) -> vec2<f32> {
  let rows = f32(fine.size.y);
  let col = i32(floor(place.x));
  let row = i32(min(floor(clamp(place.y - 0.5, 0.0, rows - 1.0)), rows - 2.0));
  let low = vec2<f32>(faces(VELOCITY, col, row).x, faces(VELOCITY, col + 1, row).x);
  let high = vec2<f32>(faces(VELOCITY, col, row + 1).x, faces(VELOCITY, col + 1, row + 1).x);
  return vec2<f32>(min(min(low.x, low.y), min(high.x, high.y)), max(max(low.x, low.y), max(high.x, high.y)));
}

fn acrossBounds(place: vec2<f32>) -> vec2<f32> {
  let rows = f32(fine.size.y);
  let col = i32(floor(place.x - 0.5));
  let row = i32(min(floor(clamp(place.y, 0.0, rows)), rows - 1.0));
  let low = vec2<f32>(acrossFace(VELOCITY, col, row), acrossFace(VELOCITY, col + 1, row));
  let high = vec2<f32>(acrossFace(VELOCITY, col, row + 1), acrossFace(VELOCITY, col + 1, row + 1));
  return vec2<f32>(min(min(low.x, low.y), min(high.x, high.y)), max(max(low.x, low.y), max(high.x, high.y)));
}

// MacCormack's correction for the velocity, as correctDye below.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn correctVelocity(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let index = cell.y * fine.size.x + cell.x;
  let corner = vec2<f32>(cell.xy);
  let alongFace = corner + vec2<f32>(0.0, 0.5);
  let crossFace = corner + vec2<f32>(0.5, 0.0);
  let fixed = carriedFlow[index] + 0.5 * (velocityIn[index] - returnedFlow[index]);
  let alongRange = alongBounds(alongFace - carrierAt(alongFace));
  let acrossRange = acrossBounds(crossFace - carrierAt(crossFace));
  velocityOut[index] = vec2<f32>(
    clamp(fixed.x, alongRange.x, alongRange.y),
    select(0.0, clamp(fixed.y, acrossRange.x, acrossRange.y), cell.y > 0u),
  );
}

// The fine velocity's curl at a cell's low corner.
fn curlAt(col: i32, row: i32) -> f32 {
  if (row <= 0 || row >= i32(fine.size.y)) {
    return 0.0;
  }
  let here = faces(VELOCITY, col, row);
  return here.y - faces(VELOCITY, col - 1, row).y - (here.x - faces(VELOCITY, col, row - 1).x);
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn carryDye(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let centre = vec2<f32>(cell.xy) + 0.5;
  dyeOut[cell.y * fine.size.x + cell.x] = dyeAt(centre - carrierAt(centre));
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn returnDye(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let centre = vec2<f32>(cell.xy) + 0.5;
  dyeOut[cell.y * fine.size.x + cell.x] = dyeAt(centre + carrierAt(centre));
}

// MacCormack's correction: half of what a step there and back lost is put back, and the result
// held between the four cells the step read from, so no new peak or hollow appears.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn correctDye(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let index = cell.y * fine.size.x + cell.x;
  let centre = vec2<f32>(cell.xy) + 0.5;
  let corner = vec2<i32>(floor(centre - carrierAt(centre) - 0.5));
  let around = vec4<f32>(
    dyeCell(corner.x, corner.y), dyeCell(corner.x + 1, corner.y),
    dyeCell(corner.x, corner.y + 1), dyeCell(corner.x + 1, corner.y + 1),
  );
  let lowest = min(min(around.x, around.y), min(around.z, around.w));
  let highest = max(max(around.x, around.y), max(around.z, around.w));
  dyeOut[index] = clamp(carried[index] + 0.5 * (dyeIn[index] - returned[index]), lowest, highest);
}

// Carries every line point one step (midpoint rule), so the lines stay with the dye.
@compute @workgroup_size(LINE_WORKGROUP)
fn advectPoints(@builtin(global_invocation_id) invocation: vec3<u32>) {
  if (invocation.x >= arrayLength(&pointsIn)) {
    return;
  }
  let point = pointsIn[invocation.x] * fine.scale;
  let middle = point + 0.5 * carrierAt(point);
  pointsOut[invocation.x] = (point + carrierAt(middle)) / fine.scale;
}

// A stage's dye, and the curl of the fine velocity for the band preview.
@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn keepStage(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell)) {
    return;
  }
  let index = cell.y * fine.size.x + cell.x;
  let curl = curlAt(i32(cell.x), i32(cell.y));
  let coded = 0.5 + 0.5 * sign(curl) * sqrt(min(abs(curl) / VORTICITY_TOP, 1.0));
  let dye = u32(round(clamp(dyeIn[index] / FOOTPRINT_TOP, 0.0, 1.0) * 65535.0));
  snapshots[kept.stage * fine.size.x * fine.size.y + index] = dye | (u32(round(coded * 65535.0)) << 16u);
}
