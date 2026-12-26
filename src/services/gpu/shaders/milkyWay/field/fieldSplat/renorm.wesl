// fieldSplat/renorm.wesl — the arm-cloud and spur-cloud tiers' consume-time
// renorm, read by both stages: the fragment scales the emission with it, the
// vertex stage the peak its adaptive cut is sized from.

import package::milkyWay::field::io::uniforms;

// The reciprocal weight sums ringReduce.wesl writes. Declared here, not in
// io.wesl, so 'layout: auto' binds them for this pass alone.
@group(0) @binding(15) var<storage, read> armCloudRenorm: array<f32>;
@group(0) @binding(16) var<storage, read> spurCloudRenorm: array<f32>;

// Records carry no provenance lane, so a tier is told by the slot range
// 'inst' falls in (io.wesl: perf.zw, and counts2.x with dustCarve.w). Every
// other component reads 1.
fn fieldRenormScale(inst: u32) -> f32 {
  let armStart = u32(uniforms.perf.z);
  let armEnd = u32(uniforms.perf.w);
  let spurStart = u32(uniforms.counts2.x);
  let spurEnd = u32(uniforms.dustCarve.w);
  if (inst >= armStart && inst < armEnd) {
    return armCloudRenorm[0];
  }
  if (inst >= spurStart && inst < spurEnd) {
    return spurCloudRenorm[0];
  }
  return 1.0;
}
