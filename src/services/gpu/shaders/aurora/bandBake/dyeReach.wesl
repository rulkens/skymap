// aurora/bandBake/dyeReach.wesl — a stage of the footprint texture from the fine fluid's kept
// dye: r the dye, g the vorticity for the preview, b how far the nearest dye is, which is what
// the march skips empty space by (aurora/io.wesl holds the encodings). The distance is found by
// jump flooding (Rong and Tan 2006). The march blends two neighbouring stages, so a texel's
// distance is to the nearest dye of its own stage or either neighbour: blended, it then never
// overstates how far the blended dye is.

import package::aurora::io::DYE_REACH_TEXELS;
import package::aurora::io::DYE_FLOOR;
import package::aurora::bandBake::io::Kept;
import package::aurora::bandBake::io::WORKGROUP;
import package::aurora::bandBake::io::wrapped;
import package::aurora::bandBake::io::outside;

const NONE: u32 = 0xffffffffu;

struct Reach {
  // Fine cells.
  size: vec2<u32>,
  stages: u32,
}

struct Flood {
  // Cells between a cell and the neighbours it asks.
  jump: i32,
}

@group(0) @binding(0) var<uniform> reach: Reach;
@group(0) @binding(1) var<uniform> kept: Kept;
@group(0) @binding(2) var<uniform> flood: Flood;
// fineFluid.wesl's keepStage.
@group(0) @binding(3) var<storage, read> snapshots: array<u32>;
// Per cell the nearest cell with dye, x in the low 16 bits and y in the high, or NONE.
@group(0) @binding(4) var<storage, read> nearestIn: array<u32>;
@group(0) @binding(5) var<storage, read_write> nearestOut: array<u32>;
@group(0) @binding(6) var footprint: texture_storage_3d<rgba8unorm, write>;

// Dye over FOOTPRINT_TOP, 0 below the floor: the march must find none where the distance
// says there is none.
fn dyeOf(stage: u32, index: u32) -> f32 {
  let dye = f32(snapshots[stage * reach.size.x * reach.size.y + index] & 0xffffu) / 65535.0;
  return select(0.0, dye, dye >= DYE_FLOOR);
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn seedReach(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, reach.size)) {
    return;
  }
  let index = cell.y * reach.size.x + cell.x;
  let before = u32(max(i32(kept.stage) - 1, 0));
  let after = min(kept.stage + 1u, reach.stages - 1u);
  let dye = max(dyeOf(kept.stage, index), max(dyeOf(before, index), dyeOf(after, index)));
  nearestOut[index] = select(NONE, cell.x | (cell.y << 16u), dye > 0.0);
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn floodReach(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, reach.size)) {
    return;
  }
  let size = vec2<i32>(reach.size);
  let here = vec2<i32>(cell.xy);
  var best = NONE;
  var bestSquared = 1e12;
  for (var down = -1; down <= 1; down += 1) {
    for (var right = -1; right <= 1; right += 1) {
      var asked = here + vec2<i32>(right, down) * flood.jump;
      if (asked.y < 0 || asked.y >= size.y) {
        continue;
      }
      asked.x = wrapped(asked.x, size.x);
      let found = nearestIn[u32(asked.y * size.x + asked.x)];
      if (found == NONE) {
        continue;
      }
      var offset = vec2<f32>(vec2<i32>(i32(found & 0xffffu), i32(found >> 16u)) - here);
      // The nearest copy round the periodic axis.
      offset.x -= f32(size.x) * round(offset.x / f32(size.x));
      let squared = dot(offset, offset);
      if (squared < bestSquared) {
        bestSquared = squared;
        best = found;
      }
    }
  }
  nearestOut[cell.y * reach.size.x + cell.x] = best;
}

@compute @workgroup_size(WORKGROUP, WORKGROUP)
fn writeStage(@builtin(global_invocation_id) cell: vec3<u32>) {
  if (outside(cell.xy, reach.size)) {
    return;
  }
  let index = cell.y * reach.size.x + cell.x;
  let found = nearestIn[index];
  var away = 1.0;
  if (found != NONE) {
    var offset = vec2<f32>(vec2<i32>(i32(found & 0xffffu), i32(found >> 16u)) - vec2<i32>(cell.xy));
    offset.x -= f32(reach.size.x) * round(offset.x / f32(reach.size.x));
    // Rounded down to what eight bits hold, never up.
    away = floor(min(length(offset) / DYE_REACH_TEXELS, 1.0) * 255.0) / 255.0;
  }
  let vorticity = f32(snapshots[kept.stage * reach.size.x * reach.size.y + index] >> 16u) / 65535.0;
  // The square root: eight bits then hold a wide body's dim skirt.
  textureStore(
    footprint,
    vec3<u32>(cell.xy, kept.stage),
    vec4<f32>(sqrt(dyeOf(kept.stage, index)), vorticity, away, 1.0),
  );
}
