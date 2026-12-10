// mcpm/decay.wesl — Polyphorm's cs_field_decay: one 27-tap weighted blur of the deposit
// field times decayFactor, plus a per-voxel dithered decay of the trace.
//
// A workgroup owns a DECAY_TILE_X x DECAY_TILE_Y column and marches it through DECAY_Z_CHUNK
// planes, staging each deposit plane plus a 1-voxel halo in workgroup memory once instead of
// 27 scattered loads per voxel (decay 56 -> 21 ms at the anchor box). Taps read 'deposit'
// and land in 'depositOut'; the host swaps the physical buffers per step, so no tap can
// observe this step's writes. Partial tiles at the far faces are guarded: the dispatch
// only has to cover the grid.

import package::mcpm::constants::DECAY_TILE_X;
import package::mcpm::constants::DECAY_TILE_Y;
import package::mcpm::constants::DECAY_Z_CHUNK;
import package::mcpm::constants::QUIRK_DECAY_WEIGHT_ALL_INT3;
import package::mcpm::constants::QUIRK_DITHERED_TRACE_DECAY;
import package::mcpm::io::sim;
import package::mcpm::io::deposit;
import package::mcpm::grid::loadDeposit;
import package::mcpm::grid::storeDepositOut;
import package::mcpm::grid::scaleTrace;
import package::mcpm::rng::Rng;
import package::mcpm::rng::wangHash;
import package::mcpm::rng::rngSetSeed;
import package::mcpm::rng::rngNextFloat;

// Frozen-deposit mode's split of this pass. The host's warm-up blurs the deposit and
// leaves the trace alone (DECAY_TRACE off); the frozen step skips the blur and seeds the
// trace dither from the converged field it keeps in 'deposit' (BLUR_DEPOSIT off).
override BLUR_DEPOSIT: bool = true;
override DECAY_TRACE: bool = true;

const HALO_X: u32 = DECAY_TILE_X + 2u;
const HALO_SLOTS: u32 = HALO_X * (DECAY_TILE_Y + 2u);
const TILE_THREADS: u32 = DECAY_TILE_X * DECAY_TILE_Y;
const SLOTS_PER_THREAD: u32 = (HALO_SLOTS + TILE_THREADS - 1u) / TILE_THREADS;

// Double-buffered, so one barrier per plane suffices: a buffer is rewritten two planes
// later, after every invocation has passed the barrier in between.
var<workgroup> planes: array<array<f32, HALO_SLOTS>, 2>;

// HLSL:69's all(int3) means 'every component non-zero' and its '== 0' inverts that, so
// under the quirk 19 taps (centre + faces + EDGES) weigh 1.0 and only the 8 corners fall off.
const CORNER_WEIGHT: f32 = 0.57735026918962576; // 1/sqrt(3)
const EDGE_WEIGHT: f32 = 0.70710678118654752;   // 1/sqrt(2), reached only with the quirk off
// The full 27-tap sums (23.6188021 under the quirk). Taps that read 0 at the low faces
// still count, so those faces darken on top of the leak.
const QUIRK_WEIGHT_SUM: f32 = 19.0 + 8.0 * CORNER_WEIGHT;
const INTENDED_WEIGHT_SUM: f32 = 7.0 + 12.0 * EDGE_WEIGHT + 8.0 * CORNER_WEIGHT;

// One axis's tap coordinate under the fork's sign-of-dividend '%': one past the far face
// wraps to 0, but -1 at the low face stays out of the grid and reads as 0, so mass leaks
// out of the x/y/z = 0 faces. -1 also marks halo slots past a partial tile, which no
// owned voxel reads.
fn tapCoord(coord: i32, size: i32) -> i32 {
  if (coord == size) { return 0; }
  return select(coord, -1, coord > size);
}

// A plane's halo slots for this invocation, 0 where the tap reads as 0.
fn loadPlaneSlots(slotIndex: array<u32, SLOTS_PER_THREAD>, slotLive: array<bool, SLOTS_PER_THREAD>,
    planeZ: i32) -> array<f32, SLOTS_PER_THREAD> {
  let tapZ = tapCoord(planeZ, sim.worldDepth);
  let planeStart = u32(max(tapZ, 0)) * u32(sim.worldWidth) * u32(sim.worldHeight);
  var values: array<f32, SLOTS_PER_THREAD>;
  for (var slotRound = 0u; slotRound < SLOTS_PER_THREAD; slotRound = slotRound + 1u) {
    values[slotRound] = 0.0;
    if (slotLive[slotRound] && tapZ >= 0) {
      values[slotRound] = f32(deposit[planeStart + slotIndex[slotRound]]);
    }
  }
  return values;
}

// Both seeds are deliberately terrible and stay that way: 113.0 * blurredDeposit truncates
// to 0 across all of empty space, and the coordinate product is 0 on the whole x/y/z = 0
// planes and aliases badly elsewhere, so the dither is banded by deposit magnitude rather
// than white — the published cube was fitted with that noise. The product stays in u32
// for the fork's wraparound.
fn decayTrace(voxel: vec3<i32>, blurredDeposit: f32) {
  let cell = vec3<u32>(voxel);
  var rng: Rng;
  rngSetSeed(&rng, wangHash(u32(113.0 * blurredDeposit)), wangHash(cell.x * cell.y * cell.z));

  var traceDecay: f32;
  if (QUIRK_DITHERED_TRACE_DECAY) {
    traceDecay = 0.985 + 0.01 * rngNextFloat(&rng);
  } else {
    // The fork's own commented-out constant (HLSL:87), which is the dither's mean, not 1.0.
    traceDecay = 0.99;
  }
  scaleTrace(voxel, traceDecay);
}

@compute @workgroup_size(DECAY_TILE_X, DECAY_TILE_Y, 1)
fn cs(
  @builtin(workgroup_id) tile: vec3<u32>,
  @builtin(local_invocation_id) local: vec3<u32>,
  @builtin(local_invocation_index) lane: u32,
) {
  let dims = vec3<i32>(sim.worldWidth, sim.worldHeight, sim.worldDepth);
  let origin = vec3<i32>(tile * vec3<u32>(DECAY_TILE_X, DECAY_TILE_Y, DECAY_Z_CHUNK));
  let column = origin.xy + vec2<i32>(local.xy);
  let ownsColumn = all(column < dims.xy);
  let zEnd = min(origin.z + i32(DECAY_Z_CHUNK), dims.z);

  if (!BLUR_DEPOSIT) {
    // Frozen: 'deposit' already holds the converged field, the value the blur would write,
    // though rounded to GridElem, so on f16 a voxel's dither seed can land one off.
    if (ownsColumn) {
      for (var planeZ = origin.z; planeZ < zEnd; planeZ = planeZ + 1) {
        let voxel = vec3<i32>(column, planeZ);
        decayTrace(voxel, loadDeposit(voxel));
      }
    }
    return;
  }

  var slotIndex: array<u32, SLOTS_PER_THREAD>;
  var slotLive: array<bool, SLOTS_PER_THREAD>;
  for (var slotRound = 0u; slotRound < SLOTS_PER_THREAD; slotRound = slotRound + 1u) {
    let slot = lane + slotRound * TILE_THREADS;
    let tapX = tapCoord(origin.x - 1 + i32(slot % HALO_X), dims.x);
    let tapY = tapCoord(origin.y - 1 + i32(slot / HALO_X), dims.y);
    slotLive[slotRound] = slot < HALO_SLOTS && tapX >= 0 && tapY >= 0;
    slotIndex[slotRound] = u32(max(tapY, 0)) * u32(dims.x) + u32(max(tapX, 0));
  }

  // A voxel's 9 taps in one plane split into centre, 4 axis neighbours and 4 diagonals.
  // In its own plane they weigh 1, 1, edge; one plane off (z-face, edges, corners) they
  // weigh 1, edge, corner. Loads run a plane ahead so their latency hides behind the barrier.
  let edgeWeight = select(EDGE_WEIGHT, 1.0, QUIRK_DECAY_WEIGHT_ALL_INT3);
  let centre = (local.y + 1u) * HALO_X + local.x + 1u;
  var pending = loadPlaneSlots(slotIndex, slotLive, origin.z - 1);
  var belowSide = 0.0;
  var ownCentre = 0.0;
  var ownSide = 0.0;
  for (var planeZ = origin.z - 1; planeZ <= zEnd; planeZ = planeZ + 1) {
    let buffer = u32(planeZ - origin.z + 1) & 1u;
    for (var slotRound = 0u; slotRound < SLOTS_PER_THREAD; slotRound = slotRound + 1u) {
      let slot = lane + slotRound * TILE_THREADS;
      if (slot < HALO_SLOTS) { planes[buffer][slot] = pending[slotRound]; }
    }
    if (planeZ < zEnd) { pending = loadPlaneSlots(slotIndex, slotLive, planeZ + 1); }
    workgroupBarrier();

    let tapCentre = planes[buffer][centre];
    let axis = (planes[buffer][centre - 1u] + planes[buffer][centre + 1u]) +
      (planes[buffer][centre - HALO_X] + planes[buffer][centre + HALO_X]);
    let diagonal = (planes[buffer][centre - HALO_X - 1u] + planes[buffer][centre - HALO_X + 1u]) +
      (planes[buffer][centre + HALO_X - 1u] + planes[buffer][centre + HALO_X + 1u]);
    let side = tapCentre + edgeWeight * axis + CORNER_WEIGHT * diagonal;

    // Each plane completes the voxel below it. The f32 sum differs from the fork's tap order
    // by a few ulp, which rounds to the same f16 on all but ~0.005% of voxels (1 ulp there).
    if (planeZ > origin.z && ownsColumn) {
      let voxel = vec3<i32>(column, planeZ - 1);
      var blurredDeposit = ownCentre + belowSide + side;
      if (QUIRK_DECAY_WEIGHT_ALL_INT3) {
        blurredDeposit = blurredDeposit / QUIRK_WEIGHT_SUM;
      } else {
        blurredDeposit = blurredDeposit / INTENDED_WEIGHT_SUM;
      }
      blurredDeposit = blurredDeposit * sim.decayFactor;
      storeDepositOut(voxel, blurredDeposit);
      if (DECAY_TRACE) { decayTrace(voxel, blurredDeposit); }
    }
    belowSide = ownSide;
    ownCentre = tapCentre + axis + edgeWeight * diagonal;
    ownSide = side;
  }
}
