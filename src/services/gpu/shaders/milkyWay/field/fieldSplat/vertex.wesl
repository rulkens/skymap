// fieldSplat/vertex.wesl — silhouette-quad vertex stage for the primary
// field emission pass, and the one place its per-instance values are
// derived (io.wesl's flat varyings). Passes capHalfNdc = 0.0 as a LITERAL
// rather than reading uniforms.perf.x: the quad cap (the quad-cap lever) is
// an HII-only knob (io.wesl's perf.x doc) and this pass's own header always
// packs it 0. No near-fade either (contrast hiiSplat/vertex.wesl): the
// primary's disc/bulge components have a boundRadius the eye is ALWAYS
// inside at any interesting pose, so fading here would black the galaxy.

import package::milkyWay::field::fieldSplat::io::FieldSplatOut;
import package::lib::billboard::quadCorner;
import package::lib::splatSilhouette::splatNdc;
import package::lib::gaussianIntegral::symmetricTimes;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;

// armCloudRenorm/spurCloudRenorm (Task 15) — the arm-cloud/spur-cloud
// weightSum reciprocals ringReduce.wesl's csArmCloudFluxWeightSum/
// csArmSpurFluxWeightSum write, read here as read-only storage — the SAME
// "declared where it's used, not io.wesl's shared header" precedent
// dustMap/vertex.wesl's binding-14 dustRenorm sets.
@group(0) @binding(15) var<storage, read> armCloudRenorm: array<f32>;
@group(0) @binding(16) var<storage, read> spurCloudRenorm: array<f32>;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32, @builtin(instance_index) inst: u32) -> FieldSplatOut {
  let corner = quadCorner(vertexIndex);
  let center = comps[inst].center;
  let boundRadius = comps[inst].boundRadius;

  let eye = uniforms.eye.xyz;
  let camRight = uniforms.camRight.xyz;
  let camUp = uniforms.camUp.xyz;
  let camFwd = uniforms.camFwd.xyz;

  // View-space offset of the centre: viewDepth along the gaze, viewX/viewY across it.
  let rel = center - eye;
  let viewDepth = dot(rel, camFwd);
  let viewX = dot(rel, camRight);
  let viewY = dot(rel, camUp);

  // Consume-time renorm, gated by which slot RANGE 'inst' falls in, since
  // FieldComponentRec carries no provenance lane and this one pass draws
  // disc/bulge/ridge-chain/arm-cloud/spur-cloud components together.
  // armCloudRange (perf.zw) and spurCloudRange (counts2.x, dustCarve.w) are
  // the two tiers' [start, end) reservations in this galaxy's emission
  // mixture; every other component falls outside both and reads scale 1.
  var renormScale = 1.0;
  let armStart = u32(uniforms.perf.z);
  let armEnd = u32(uniforms.perf.w);
  let spurStart = u32(uniforms.counts2.x);
  let spurEnd = u32(uniforms.dustCarve.w);
  if (inst >= armStart && inst < armEnd) {
    renormScale = armCloudRenorm[0];
  } else if (inst >= spurStart && inst < spurEnd) {
    renormScale = spurCloudRenorm[0];
  }

  var out: FieldSplatOut;
  out.invCovDiagonal = comps[inst].invCovDiagonal;
  out.invCovOffDiagonal = comps[inst].invCovOffDiagonal;
  out.originFromCenter = -rel;
  out.invCovTimesOrigin = symmetricTimes(-rel, out.invCovDiagonal, out.invCovOffDiagonal);
  // counts.w is primaryCount: an extra's emission never darkens under the
  // primary's dust (io.wesl's counts.w doc).
  out.radianceAndDustFlag = vec4<f32>(
    comps[inst].color * (comps[inst].amplitude * renormScale),
    select(0.0, 1.0, inst < u32(uniforms.counts.w)),
  );

  let ndc = splatNdc(corner, viewX, viewY, viewDepth, boundRadius, uniforms.frustum, 0.0);
  out.pos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
