// hiiSplat/vertex.wesl — silhouette-quad vertex stage shared by every HII
// pipeline (hiiYoung, hiiErosion, hiiExtras), and the one place a
// component's per-instance values are derived (io.wesl's flat varyings),
// the near-camera fade included: it depends on the eye and the component
// alone, never on the pixel.

import package::milkyWay::field::hiiSplat::io::HiiSplatOut;
import package::lib::billboard::quadCorner;
import package::lib::splatSilhouette::splatNdc;
import package::lib::gaussianIntegral::symmetricTimes;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32, @builtin(instance_index) inst: u32) -> HiiSplatOut {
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

  // A component the eye has flown inside fades to nothing rather than
  // shading its fullscreen-fallback quad (splatSilhouette.wesl's SPLAT_CUT)
  // at full cost. The window is in boundRadius multiples; start <= end or
  // start <= 0 disables the fade.
  let fadeStart = uniforms.youngStars.z;
  let fadeEnd = uniforms.youngStars.w;
  var nearFade = 1.0;
  if (fadeStart > fadeEnd && fadeStart > 0.0) {
    nearFade = smoothstep(fadeEnd * boundRadius, fadeStart * boundRadius, length(rel));
  }

  var out: HiiSplatOut;
  out.corner = corner;
  out.invCovDiagonal = comps[inst].invCovDiagonal;
  out.invCovOffDiagonal = comps[inst].invCovOffDiagonal;
  out.originFromCenter = -rel;
  out.invCovTimesOrigin = symmetricTimes(-rel, out.invCovDiagonal, out.invCovOffDiagonal);
  // counts.w is primaryCount: an extra's emission never darkens under the
  // primary's dust (io.wesl's counts.w doc).
  out.radianceAndDustFlag = vec4<f32>(
    comps[inst].color * comps[inst].amplitude,
    select(0.0, 1.0, inst < u32(uniforms.counts.w)),
  );
  out.textureStarsFade = vec3<f32>(comps[inst].textureWeight, comps[inst].starsWeight, nearFade);

  // Fully faded: the same degenerate off-clip-volume corner
  // splatSilhouette.wesl's fully-behind-camera branch collapses to.
  var ndc = vec2<f32>(2.0, 2.0);
  if (nearFade > 0.0) {
    ndc = splatNdc(corner, viewX, viewY, viewDepth, boundRadius, uniforms.frustum, uniforms.perf.x);
  }
  out.pos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
