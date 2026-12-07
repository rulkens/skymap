// fieldSplat/fragment.wesl — primary field emission fragment (disc/arm/
// bulge). Ray coeffs + the cut early-out, then the four-slice dust-
// attenuated emission via dustAttenuation.wesl. No texture machinery, no
// near-fade, no quad-cap feather: this pass's header always packs
// dustDetail.y (the HII texture gate) and perf.x (the quad cap) at 0, so the
// absence of that code here is structural, matching what those knobs
// already force at runtime.

import package::milkyWay::field::fieldSplat::io::FieldSplatOut;
import package::milkyWay::field::fieldSplat::renorm::fieldRenormScale;
import package::lib::camera::cameraRayFromNdc;
import package::lib::gaussianIntegral::gaussianRayCoeffs;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;
import package::milkyWay::field::dustAttenuation::componentEmission;

@fragment
fn fs(input: FieldSplatOut) -> @location(0) vec4<f32> {
  // Reconstructs the world-space ray from the interpolated NDC rather than
  // passing one down from the vertex stage: cheap and avoids an extra varying.
  let rayDir = cameraRayFromNdc(input.ndc, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);
  let rayOrigin = uniforms.eye.xyz;

  let inst = input.instCut.x;
  let rec = comps[inst];
  let originFromCenter = rayOrigin - rec.center;

  let coeffs = gaussianRayCoeffs(originFromCenter, rayDir, rec.invCovDiagonal, rec.invCovOffDiagonal);

  // q (coeffs.z) is the ray's own closest-approach squared Mahalanobis
  // distance. Past the vertex stage's cut (splatSilhouette.wesl's
  // splatCutSq) this fragment sits in a corner of the quad's rectangle,
  // where the component adds less than its target can show.
  if (coeffs.z > bitcast<f32>(input.instCut.y)) {
    return vec4<f32>(0.0);
  }

  let primaryCount = u32(uniforms.counts.w);
  let emission = componentEmission(
    input.pos.xy,
    inst,
    primaryCount,
    coeffs,
    rec.amplitude * fieldRenormScale(inst),
    rec.color,
  );

  // Exposure (eye.w) multiplies emission only, never the attenuation
  // above: the dust column is physical, not a look knob that should
  // brighten or dim with the field's whole-frame exposure. debugView.w is
  // the combined galaxy dimming weight (io.wesl's debugView doc) — 1 with
  // every debug view off, so this multiply is a no-op at the default.
  // Alpha 0: the additive upsample folds this into HDR and the compositor
  // forces 1.0, so a quad writing coverage would swamp nothing usefully.
  return vec4<f32>(emission * uniforms.eye.w * uniforms.debugView.w, 0.0);
}
