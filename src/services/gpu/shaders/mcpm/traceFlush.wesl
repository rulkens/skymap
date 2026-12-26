// mcpm/traceFlush.wesl — applies the trace decay the steps since the last flush still owe.
// The trace decays by one constant factor per step, so the host defers it: the stored trace
// is the true one times sim.traceScale (traceScale.ts), propagate scales its adds to match,
// and this pass divides that scale back out before anything reads the trace. It marches
// decay's tile shape, so decayDispatch covers the grid for it too.

import package::mcpm::constants::DECAY_TILE_X;
import package::mcpm::constants::DECAY_TILE_Y;
import package::mcpm::constants::DECAY_Z_CHUNK;
import package::mcpm::io::sim;
import package::mcpm::grid::scaleTrace;

@compute @workgroup_size(DECAY_TILE_X, DECAY_TILE_Y, 1)
fn cs(@builtin(global_invocation_id) invocation: vec3<u32>) {
  let column = vec2<i32>(invocation.xy);
  let zStart = i32(invocation.z * DECAY_Z_CHUNK);
  let zEnd = min(zStart + i32(DECAY_Z_CHUNK), sim.worldDepth);
  let owedDecay = 1.0 / sim.traceScale;
  for (var planeZ = zStart; planeZ < zEnd; planeZ = planeZ + 1) {
    scaleTrace(vec3<i32>(column, planeZ), owedDecay);
  }
}
