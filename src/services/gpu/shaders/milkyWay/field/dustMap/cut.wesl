// dustMap/cut.wesl — where a dust component stops. The vertex stage sizes
// the quad with dustCutSq() and hands the fragment the same number, so the
// two cannot disagree. Also home to what both stages read to get there: the
// renorm, the carve boundary and the edge-on gate.

import package::lib::splatSilhouette::SplatAxes;
import package::lib::splatSilhouette::splatCutSq;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::dustDetail::DETAIL_MAX;

// The Larson mass scale ringReduce.wesl's csSurvivorSum writes. Records stay
// raw, so every other reader of 'comps' sees the un-renormalised amplitude.
// Declared here, not in io.wesl, so 'layout: auto' binds it for this pass alone.
@group(0) @binding(14) var<storage, read> dustRenorm: array<f32>;

// The un-carved boundary, in sigma: the Gaussian is at 1 percent of its peak.
const RHO0: f32 = 3.0;

// The ISM map is 2D, so near edge-on a vertical run of fragments hits one
// texel and the detail term stripes. Eyeballed; face-on must stay a no-op.
const EDGE_ON_START: f32 = 0.15;
const EDGE_ON_FULL: f32 = 0.45;

// Half-width of the carve's smoothstep, in sigma: 0.9 is a soft airbrushed
// tear, 0.06 a crisp torn edge.
fn dustCarveHalfWidth() -> f32 {
  return mix(0.9, 0.06, clamp(uniforms.dustCarve.y, 0.0, 1.0));
}

fn dustDetailEdgeOnFade() -> f32 {
  return smoothstep(EDGE_ON_START, EDGE_ON_FULL, abs(uniforms.camFwd.y));
}

// dustPeakGain — the most the fragment multiplies a component's smooth
// column by. EVERY multiplier fragment.wesl applies needs its bound here: one
// that can exceed 1 and is missing under-sizes the cut, silently.
//   renorm      dustRenorm[0], exact
//   erosion     1 + amplitude: the noise is in [0, 1], so the shaped term is at most 1
//   map detail  DETAIL_MAX, its own clamp, scaled by the edge-on gate
//   carve       at most 1; dustCutSq takes its outer edge instead
fn dustPeakGain() -> f32 {
  let erosion = 1.0 + max(uniforms.dustNoise.y, 0.0);
  let detail = 1.0 + select(0.0, DETAIL_MAX - 1.0, uniforms.dustDetail.x > 0.0) * dustDetailEdgeOnFade();
  return dustRenorm[0] * erosion * detail;
}

// dustCutSq — the squared Mahalanobis distance past which a component is not
// drawn: where its optical depth is under the floor (dustSlices.w), and never
// past the carve's outer edge. Carving pulls the boundary inward only, so its
// mask is exactly 0 beyond RHO0 + halfWidth whatever the noise reads.
fn dustCutSq(axes: SplatAxes, boundRadius: f32, amplitude: f32, carved: bool) -> f32 {
  let cutSq = splatCutSq(axes, boundRadius, abs(amplitude) * dustPeakGain(), uniforms.dustSlices.w);
  if (!carved) {
    return cutSq;
  }
  let edge = RHO0 + dustCarveHalfWidth();
  return min(cutSq, edge * edge);
}
