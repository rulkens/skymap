// mcpm/traceDecay.wesl — the trace's per-voxel decay factor d, the one home of its dither
// hash. Decay scales the trace by it; frozen propagate divides its trace adds by powers of
// it, so both must draw the very same d for a voxel.
//
// Frozen steps decay the trace once per window of K steps (createMcpmHarness): with the
// deposit constant, d has no step input, so an add made w steps into a window and divided
// by d^w comes out of the window's single d^K scale exactly as w..K-1 per-step decays
// would leave it, up to f16 rounding.

import package::mcpm::constants::QUIRK_DITHERED_TRACE_DECAY;
import package::mcpm::rng::Rng;
import package::mcpm::rng::wangHash;
import package::mcpm::rng::rngSetSeed;
import package::mcpm::rng::rngNextFloat;

// Both seeds are deliberately terrible and stay that way: 113.0 * deposit truncates to 0
// across all of empty space, and the coordinate product is 0 on the whole x/y/z = 0 planes
// and aliases badly elsewhere, so the dither is banded by deposit magnitude rather than
// white — the published cube was fitted with that noise. The product stays in u32 for the
// fork's wraparound. 'deposit' is the blurred field decay writes, as stored on frozen steps.
fn traceDecayFactor(voxel: vec3<i32>, deposit: f32) -> f32 {
  let cell = vec3<u32>(voxel);
  var rng: Rng;
  rngSetSeed(&rng, wangHash(u32(113.0 * deposit)), wangHash(cell.x * cell.y * cell.z));
  if (QUIRK_DITHERED_TRACE_DECAY) {
    return 0.985 + 0.01 * rngNextFloat(&rng);
  }
  // The fork's own commented-out constant (HLSL:87), which is the dither's mean, not 1.0.
  return 0.99;
}

// factor^steps by repeated product, not pow(): pow(factor, 1.0) need not return factor,
// and a window of one step must stay bitwise the per-step decay.
fn traceDecayPower(factor: f32, steps: u32) -> f32 {
  var power = 1.0;
  for (var step = 0u; step < steps; step = step + 1u) {
    power = power * factor;
  }
  return power;
}
