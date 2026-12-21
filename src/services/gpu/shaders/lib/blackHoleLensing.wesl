// lib/blackHoleLensing.wesl — the black-hole lens pass's per-frame uniform struct.
// 'SchwarzschildDeflectionLut.samples' upload as a separate 1D texture, NOT a field
// here: only the two scalars that address it and its texel count ride in the buffer.
// 'diskScaleHeightRs' through 'emissionTint' are DebugPanel knobs
// ('settings.blackHoleLensingTuning') or per-frame layer-derived scalars;
// 'viewBasis'/'frustumTan' feed the per-view fullscreen-triangle pass's ray reconstruction.

import package::lib::camera::CameraUniforms;

struct BlackHoleLensingUniforms {
  cam: CameraUniforms,
  schwarzschildRadiusM: f32, // r_s in metres
  innerRs: f32, // emission annulus inner edge, r_s units
  outerRs: f32, // emission annulus outer edge, r_s units
  inclinationRad: f32,
  positionAngleRad: f32,
  flickerAmp: f32,
  _pad0: f32, // unread; flickerTimescaleS only feeds the CPU-side flickerPhase
  flickerPhase: f32, // sim-clock-derived, per frame
  lutMinImpactParamRs: f32,
  lutMaxImpactParamRs: f32,
  lutSampleCount: f32, // the LUT texture's texel count
  bandAlpha: f32, // the fade band's own alpha this frame
  anchorPosRelCamM: vec3<f32>, // camera-relative anchor, metres (f64->f32 rebase seam)
  diskScaleHeightRs: f32,
  edgeFadeStartFraction: f32,
  dopplerStrength: f32,
  emissionStrength: f32,
  edgeFadeEndRs: f32, // escape fade's end impact parameter, r_s units; derived per frame, floored at lutMaxImpactParamRs
  emissionTint: vec3<f32>,
  _pad1: f32,
  viewBasis: mat3x3<f32>, // THIS view's camera right|up|forward, in the camera-centred body frame anchorPosRelCamM lives in
  frustumTan: vec4<f32>, // THIS view's frustum tangents: tanLeft, tanRight, tanDown, tanUp
};
