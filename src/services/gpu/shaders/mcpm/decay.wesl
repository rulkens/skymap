// mcpm/decay.wesl — Polyphorm's cs_field_decay: one 27-tap weighted blur of the deposit
// field times decayFactor, plus a per-voxel dithered decay of the trace.
//
// Addressing transform: the fork's tex_in/tex_out/tex_trace texel fetches become grid.wesl
// buffer indices. The blur's out-of-range zero is load-bearing rather than defensive: the
// low-boundary quirk below is defined by it. Taps read 'deposit' and the result lands
// in 'depositOut'; the host swaps the physical buffers per step, so no tap can observe
// this step's writes. Dispatch is dims/8 with no tail guard, exactly like the fork: every
// grid dimension is a multiple of 8 by host contract.

import package::mcpm::constants::DECAY_WG_X;
import package::mcpm::constants::DECAY_WG_Y;
import package::mcpm::constants::DECAY_WG_Z;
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

// Spike, the frozen-deposit split of this pass. The host's warm-up blurs the deposit and
// leaves the trace alone (DECAY_TRACE off); the frozen step skips the blur and seeds the
// trace dither from the converged field it keeps in 'deposit' (BLUR_DEPOSIT off).
override BLUR_DEPOSIT: bool = true;
override DECAY_TRACE: bool = true;

// Tap weight by how many of a tap's offsets are non-zero: 0 centre, 1 face, 2 edge, 3 corner.
// HLSL:69's all(int3) means 'every component non-zero' and its '== 0' inverts that, so
// under the quirk 19 taps (centre + faces + EDGES) weigh 1.0 and only the 8 corners fall off.
const CORNER_WEIGHT: f32 = 0.57735026918962576; // 1/sqrt(3)
const EDGE_WEIGHT: f32 = 0.70710678118654752;   // 1/sqrt(2), reached only with the quirk off
// The full 27-tap sums (23.6188021 under the quirk, the old per-tap f32 sum exactly).
// Taps that read 0 at the low faces still count, so those faces darken on top of the leak.
const QUIRK_WEIGHT_SUM: f32 = 19.0 + 8.0 * CORNER_WEIGHT;
const INTENDED_WEIGHT_SUM: f32 = 7.0 + 12.0 * EDGE_WEIGHT + 8.0 * CORNER_WEIGHT;

fn tapWeight(nonZeroOffsets: u32) -> f32 {
  if (nonZeroOffsets == 3u) { return CORNER_WEIGHT; }
  if (nonZeroOffsets == 2u && !QUIRK_DECAY_WEIGHT_ALL_INT3) { return EDGE_WEIGHT; }
  return 1.0;
}

// One axis's tap coordinates for offsets -1, 0, +1 under the fork's sign-of-dividend '%':
// the +1 tap at the far face wraps to 0, but the -1 tap at coordinate 0 stays -1, out of
// the grid, and reads as 0, so mass leaks out of the x/y/z = 0 faces.
fn axisTaps(coord: i32, size: i32) -> vec3<i32> {
  return vec3<i32>(coord - 1, coord, select(coord + 1, 0, coord + 1 == size));
}

// The per-axis wrap and the low-face test run once per voxel rather than once per tap, which
// is what made this pass 4x slower. Taps sum in the old x-outer, z-inner order; the f32 result
// stays within a few ulp of the per-tap kernel (whose runtime 1/sqrt(3) was itself approximate
// on Metal) and rounds to the same f16 almost everywhere. A low-face tap loads a clamped
// in-grid voxel and then selects 0, the value the guarded load returned.
fn blurDeposit(voxel: vec3<i32>) -> f32 {
  let tapsX = axisTaps(voxel.x, sim.worldWidth);
  let tapsY = axisTaps(voxel.y, sim.worldHeight);
  let tapsZ = axisTaps(voxel.z, sim.worldDepth);
  let lowTapInGrid = voxel > vec3<i32>(0);
  let columns = vec3<u32>(max(tapsX, vec3<i32>(0)));
  let rows = vec3<u32>(max(tapsY, vec3<i32>(0))) * u32(sim.worldWidth);
  let planes = vec3<u32>(max(tapsZ, vec3<i32>(0))) * u32(sim.worldWidth * sim.worldHeight);

  // The fork accumulates a vec2 whose second lane is structurally dead: the bound D3D11
  // format was single-channel R16_FLOAT, so it never carried anything but 0.
  var blurredDeposit: f32 = 0.0;
  for (var tapX: u32 = 0u; tapX < 3u; tapX = tapX + 1u) {
    for (var tapY: u32 = 0u; tapY < 3u; tapY = tapY + 1u) {
      for (var tapZ: u32 = 0u; tapZ < 3u; tapZ = tapZ + 1u) {
        let tapInGrid = (tapX != 0u || lowTapInGrid.x) && (tapY != 0u || lowTapInGrid.y) &&
          (tapZ != 0u || lowTapInGrid.z);
        let tapIndex = columns[tapX] + rows[tapY] + planes[tapZ];
        let tapValue = select(0.0, f32(deposit[tapIndex]), tapInGrid);
        let nonZeroOffsets = u32(tapX != 1u) + u32(tapY != 1u) + u32(tapZ != 1u);
        blurredDeposit = blurredDeposit + tapWeight(nonZeroOffsets) * tapValue;
      }
    }
  }
  if (QUIRK_DECAY_WEIGHT_ALL_INT3) { return blurredDeposit / QUIRK_WEIGHT_SUM; }
  return blurredDeposit / INTENDED_WEIGHT_SUM;
}

@compute @workgroup_size(DECAY_WG_X, DECAY_WG_Y, DECAY_WG_Z)
fn cs(@builtin(global_invocation_id) gid: vec3<u32>) {
  let voxel = vec3<i32>(gid);

  var blurredDeposit: f32;
  if (BLUR_DEPOSIT) {
    blurredDeposit = blurDeposit(voxel) * sim.decayFactor;
    storeDepositOut(voxel, blurredDeposit);
  } else {
    // Frozen: 'deposit' already holds the converged field, the value the blur would write,
    // though rounded to GridElem, so on f16 a voxel's dither seed can land one off.
    blurredDeposit = loadDeposit(voxel);
  }
  if (!DECAY_TRACE) { return; }

  // Both seeds are deliberately terrible and stay that way: 113.0 * blurredDeposit truncates to 0
  // across all of empty space, and the coordinate product is 0 on the whole x/y/z = 0
  // planes and aliases badly elsewhere, so the dither is banded by deposit magnitude
  // rather than white — the published cube was fitted with that noise. The product stays
  // in u32 for the fork's wraparound.
  var rng: Rng;
  rngSetSeed(&rng, wangHash(u32(113.0 * blurredDeposit)), wangHash(gid.x * gid.y * gid.z));

  var traceDecay: f32;
  if (QUIRK_DITHERED_TRACE_DECAY) {
    traceDecay = 0.985 + 0.01 * rngNextFloat(&rng);
  } else {
    // The fork's own commented-out constant (HLSL:87), which is the dither's mean, not 1.0.
    traceDecay = 0.99;
  }
  scaleTrace(voxel, traceDecay);
}
