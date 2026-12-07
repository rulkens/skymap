// hiiSplat/shadeCommon.wesl — fragment-stage helpers shared by every HII
// fragment (youngFragment, erosionFragment, extrasFragment): ray
// reconstruction + the SPLAT_CUT early-out + the base dust-attenuated
// emission (baseHiiShading), the quad-cap edge feather (quadCapFeather) and
// the shared exposure/debug-view tail (hiiExposureMultiply). Each fragment
// file multiplies baseHiiShading's emission by its own texture-modulation
// term before calling the last two.

import package::milkyWay::field::hiiSplat::io::HiiSplatOut;
import package::lib::splatSilhouette::SPLAT_CUT;
import package::lib::camera::cameraRayFromNdc;
import package::lib::gaussianIntegral::gaussianRayCoeffs;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::dustAttenuation::componentEmission;

// Feather start, in quad-corner units ([-1,1] per axis) — where the
// capped-quad edge fade begins. Only bites when uniforms.perf.x (the HII quad-cap
// lever) is live and actually truncated a component's gaussian mid-gradient.
const QUAD_FEATHER_START: f32 = 0.7;

// HiiComponentShading — everything a fragment file needs, computed once:
// the ray coeffs, the base (dust-attenuated, not yet texture-modulated)
// emission, and the ray every texture-modulation term derives its own
// sample point from.
struct HiiComponentShading {
  coeffs: vec3<f32>,
  emission: vec3<f32>,
  rayOrigin: vec3<f32>,
  rayDir: vec3<f32>,
  cut: bool,
}

// baseHiiShading — ray reconstruction, the SPLAT_CUT early-out and the base
// dust-attenuated emission every HII fragment starts from. Callers must
// return vec4(0) without evaluating anything else when '.cut' is true.
fn baseHiiShading(input: HiiSplatOut) -> HiiComponentShading {
  let rayDir = cameraRayFromNdc(input.ndc, uniforms.camRight.xyz, uniforms.camUp.xyz, uniforms.camFwd.xyz, uniforms.frustum);

  let coeffs = gaussianRayCoeffs(
    input.originFromCenter,
    input.invCovTimesOrigin,
    rayDir,
    input.invCovDiagonal,
    input.invCovOffDiagonal,
  );

  var result: HiiComponentShading;
  result.coeffs = coeffs;
  result.rayOrigin = uniforms.eye.xyz;
  result.rayDir = rayDir;
  result.cut = coeffs.z > SPLAT_CUT * SPLAT_CUT;
  if (result.cut) {
    result.emission = vec3<f32>(0.0);
    return result;
  }

  result.emission = componentEmission(
    input.pos.xy,
    input.radianceAndDustFlag.w > 0.5,
    coeffs,
    input.radianceAndDustFlag.xyz,
  );
  return result;
}

// quadCapFeather — the capped-quad edge fade (the quad-cap lever). For a quad the cap did
// NOT shrink (uniforms.perf.x == 0), the edge sits at SPLAT_CUT sigma where the
// gaussian is already ~4e-5, so this feather is invisible there — it only
// bites where the cap truncated the gradient mid-slope.
fn quadCapFeather(corner: vec2<f32>) -> f32 {
  if (uniforms.perf.x > 0.0) {
    return 1.0 - smoothstep(QUAD_FEATHER_START, 1.0, max(abs(corner.x), abs(corner.y)));
  }
  return 1.0;
}

// hiiExposureMultiply — the shared tail every HII fragment applies to its
// own emission*texMod*fade*feather: exposure (never the attenuation above,
// which is physical) times the combined debug-view dimming weight
// (io.wesl's debugView.w doc).
fn hiiExposureMultiply(emission: vec3<f32>) -> vec3<f32> {
  return emission * uniforms.eye.w * uniforms.debugView.w;
}
