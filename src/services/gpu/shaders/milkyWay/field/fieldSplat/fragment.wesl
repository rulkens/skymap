// fieldSplat/fragment.wesl — primary field emission fragment (disc/arm/
// bulge). Ray coeffs + SPLAT_CUT early-out, then the four-slice dust-
// attenuated emission via dustAttenuation.wesl. Everything per-instance
// arrives as flat varyings (io.wesl), so this stage reads no storage. No
// texture machinery, no near-fade, no quad-cap feather: this pass's header
// always packs dustDetail.y (the HII texture gate) and perf.x (the quad cap)
// at 0, so the absence of that code here is structural.

import package::milkyWay::field::fieldSplat::io::FieldSplatOut;
import package::lib::splatSilhouette::SPLAT_CUT;
import package::lib::camera::cameraRayFromNdc;
import package::lib::gaussianIntegral::gaussianRayCoeffs;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::dustAttenuation::componentEmission;

@fragment
fn fs(input: FieldSplatOut) -> @location(0) vec4<f32> {
  // Reconstructs the world-space ray from the interpolated NDC rather than
  // passing one down from the vertex stage: cheap and avoids an extra varying.
  let rayDir = cameraRayFromNdc(input.ndc, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);

  let coeffs = gaussianRayCoeffs(
    input.originFromCenter,
    input.invCovTimesOrigin,
    rayDir,
    input.invCovDiagonal,
    input.invCovOffDiagonal,
  );

  // q (coeffs.z) is the ray's own closest-approach squared Mahalanobis
  // distance. Exceeding SPLAT_CUT^2 means this fragment sits on a
  // fullscreen-fallback quad (splatSilhouette.wesl) at a pixel the ray
  // never actually grazes the component's support.
  if (coeffs.z > SPLAT_CUT * SPLAT_CUT) {
    return vec4<f32>(0.0);
  }

  let emission = componentEmission(
    input.pos.xy,
    input.radianceAndDustFlag.w > 0.5,
    coeffs,
    input.radianceAndDustFlag.xyz,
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
