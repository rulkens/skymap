// dustMap/carve.wesl — the carve's boundary, read by both stages: the
// fragment builds its mask on it, the quad stops where that mask is zero.

import package::lib::splatSilhouette::SPLAT_CUT;
import package::milkyWay::field::io::uniforms;

// The un-carved boundary, in sigma: the Gaussian is at 1 percent of its peak.
const RHO0: f32 = 3.0;

// The cloud, which noise and carving apply to, starts at dustNoise.z (cloudOffset).
fn dustInCloud(inst: u32) -> bool {
  return inst >= u32(uniforms.dustNoise.z);
}

fn dustCarved(inst: u32) -> bool {
  return uniforms.dustCarve.x > 0.0 && dustInCloud(inst);
}

// The mask's smoothstep half-width in sigma: 0.9 a soft tear, 0.06 a crisp one.
fn dustCarveHalfWidth() -> f32 {
  return mix(0.9, 0.06, clamp(uniforms.dustCarve.y, 0.0, 1.0));
}

// The squared Mahalanobis distance past which a component adds nothing. The
// noise only pulls the boundary inward, so the mask is 0 past RHO0 + halfWidth.
fn dustCutSq(carved: bool) -> f32 {
  let full = SPLAT_CUT * SPLAT_CUT;
  let edge = RHO0 + dustCarveHalfWidth();
  return select(full, min(full, edge * edge), carved);
}
