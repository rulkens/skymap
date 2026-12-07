// milkyWay/field/dustAttenuation.wesl — the four-slice dust-attenuated
// emission integral shared by every emission fragment (fieldSplat's primary
// disc/arm/bulge AND every hiiSplat pipeline). The four per-slice RGB
// attenuations depend on the pixel alone, so dustTransmit/fragment.wesl
// computes them once into dustTransmitTex; a component here only splits its
// own column into the four slice masses and weights them. See io.wesl's
// dustSlices doc for the depth partition.
//
// The attenuation is therefore filtered AFTER its exp (a linear sample of
// T), not before (a linear sample of tau).

import package::lib::gaussianIntegral::expHalfErfc;
import package::lib::gaussianIntegral::expHalfErfcTails;
import package::lib::gaussianIntegral::GAUSS_PI;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::dustTransmitTex;
import package::milkyWay::field::io::dustTransmitSmp;

// componentEmission — one component's dust-attenuated emission integral.
// 'fragPos' is this fragment's framebuffer coordinate; 'instanceIndex'/
// 'primaryCount' gate attenuation to the PRIMARY galaxy's own components
// (io.wesl's counts.w doc — an extra's emission must never darken under the
// primary's dust); 'coeffs' is this component's own gaussianRayCoeffs().
fn componentEmission(
  fragPos: vec2<f32>,
  instanceIndex: u32,
  primaryCount: u32,
  coeffs: vec3<f32>,
  amplitude: f32,
  emissionColor: vec3<f32>,
) -> vec3<f32> {
  let quadraticCoeff = coeffs.x;
  // Ray in this component's covariance null space: no column to integrate.
  if (quadraticCoeff < 1e-12) {
    return vec3<f32>(0.0);
  }
  let sqrtHalfA = sqrt(2.0 * quadraticCoeff);
  let erfcArgAtNear = coeffs.y / sqrtHalfA;
  let columnScale = amplitude * sqrt(GAUSS_PI / (2.0 * quadraticCoeff));

  if (instanceIndex >= primaryCount) {
    return emissionColor * (columnScale * expHalfErfc(coeffs.z, erfcArgAtNear));
  }

  // tails[k] is this Gaussian's own column from slice edge t_k (t_0 = 0) to
  // infinity, so slice k's emission mass is tails[k] - tails[k+1].
  let erfcArgSlope = quadraticCoeff / sqrtHalfA;
  let tails = expHalfErfcTails(
    coeffs.z,
    vec4<f32>(erfcArgAtNear) + erfcArgSlope * vec4<f32>(0.0, uniforms.dustSlices.xyz),
  );
  // Exactly 0 only on the saturated path: the whole column lies behind the eye.
  if (tails.x <= 0.0) {
    return vec3<f32>(0.0);
  }
  // Clamped: two close tail values subtracted can lose precision to the
  // erfc rational approximation's branch seam, and a tiny negative mass
  // would otherwise darken this slice rather than mean "no mass here."
  let sliceMass = max(tails - vec4<f32>(tails.yzw, 0.0), vec4<f32>(0.0));

  // dustTransmitTex has the dust map's size, not this pass's target's, so
  // counts2.zw (this target's size) turns the fragment coordinate into a UV.
  // Lane packing: dustTransmit/io.wesl.
  let dustUv = fragPos / uniforms.counts2.zw;
  let layer0 = textureSampleLevel(dustTransmitTex, dustTransmitSmp, dustUv, 0, 0.0);
  let layer1 = textureSampleLevel(dustTransmitTex, dustTransmitSmp, dustUv, 1, 0.0);
  let layer2 = textureSampleLevel(dustTransmitTex, dustTransmitSmp, dustUv, 2, 0.0);

  let attenuatedSum = sliceMass.x * layer0.rgb
    + sliceMass.y * vec3<f32>(layer0.a, layer1.rg)
    + sliceMass.z * vec3<f32>(layer1.ba, layer2.r)
    + sliceMass.w * layer2.gba;
  return emissionColor * (columnScale * attenuatedSum);
}
