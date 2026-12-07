// hiiSplat/extrasFragment.wesl — the 'hii:extras' pass draws every
// background extra's WHOLE hii mixture concatenated: shells/DIG/young
// interleaved per-instance, deliberately not split by group for segment
// contiguity (the span is built by createGalaxyFieldRenderer.ts's hiiPack
// node — one 'hii:extras' span covers each extra's entire own contribution,
// since a per-group split across extras would stop being contiguous). This
// is the ONE fragment that legitimately keeps the data-driven textureWeight
// sign test youngFragment.wesl/erosionFragment.wesl dropped structurally — do
// not "clean it up" into a per-sign split, it would draw the wrong texture
// for whichever group runs second in an extra's own mixture.

import package::milkyWay::field::hiiSplat::io::HiiSplatOut;
import package::milkyWay::field::hiiSplat::shadeCommon::baseHiiShading;
import package::milkyWay::field::hiiSplat::shadeCommon::hiiNearFade;
import package::milkyWay::field::hiiSplat::shadeCommon::quadCapFeather;
import package::milkyWay::field::hiiSplat::shadeCommon::hiiExposureMultiply;
import package::milkyWay::field::hiiSplat::starGrain::starGrainTerm;
import package::milkyWay::field::hiiSplat::starGrain::starGrainFootprint;
import package::milkyWay::field::hiiSplat::hiiNoise::hiiNoiseTerm;
import package::milkyWay::field::dustDetail::ismCartesianUv;
import package::milkyWay::field::dustDetail::ismCartesianTex;
import package::milkyWay::field::dustDetail::ismCartesianSmp;
import package::milkyWay::field::io::uniforms;

@fragment
fn fs(input: HiiSplatOut) -> @location(0) vec4<f32> {
  let shading = baseHiiShading(input);
  // The grain's sample point, up here because starGrainFootprint takes
  // screen-space derivatives: no early return may come before it.
  let quadraticCoeff = shading.coeffs.x;
  let tPeak = max(-shading.coeffs.y / max(quadraticCoeff, 1e-12), 0.0);
  let closestPoint = shading.rayOrigin + shading.rayDir * tPeak;
  let grainFootprint = starGrainFootprint(closestPoint);
  if (shading.cut) {
    return vec4<f32>(0.0);
  }

  var emission = shading.emission;

  if (uniforms.dustDetail.y > 0.0 && shading.emissionColorTextureWeight.w != 0.0 && quadraticCoeff >= 1e-12) {
    let weight = abs(shading.emissionColorTextureWeight.w);
    var term: f32;
    // The SIGN of textureWeight picks which volume this component reads
    // (io.wesl's comps doc): negative is YOUNG STARS, everything else
    // stays on the shared ridged noise.
    if (shading.emissionColorTextureWeight.w < 0.0) {
      term = starGrainTerm(closestPoint, grainFootprint, uniforms.dustDetail.y);
      let starsWeight = shading.centerStarsWeight.w;
      if (starsWeight > 0.0) {
        let uv = ismCartesianUv(closestPoint);
        if (all(uv >= vec2<f32>(0.0)) && all(uv <= vec2<f32>(1.0))) {
          let stars = textureSampleLevel(ismCartesianTex, ismCartesianSmp, uv, 0.0).g;
          let shaped = pow(max(stars, 0.0), uniforms.youngStars.x) * uniforms.youngStars.y;
          term = term * mix(1.0, shaped, starsWeight);
        }
      }
    } else {
      term = hiiNoiseTerm(closestPoint, uniforms.dustDetail.y, uniforms.dustDetail.z);
    }
    emission = emission * mix(1.0, term, weight);
  }

  let fade = hiiNearFade(shading.originFromCenter, shading.boundRadius);
  let feather = quadCapFeather(input.corner);
  return vec4<f32>(hiiExposureMultiply(emission * fade * feather), 0.0);
}
