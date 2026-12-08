// hiiSplat/vertex.wesl — silhouette-quad vertex stage shared by every HII
// pipeline (hiiYoung, hiiErosion, hiiExtras). Every draw through this module
// IS an HII draw, so there is no need for an is-HII proxy check here — only
// the fadeStart/fadeEnd window check below, since that is a genuine live
// value this module's own header carries, independent of which draw family
// runs.

import package::milkyWay::field::hiiSplat::io::HiiSplatOut;
import package::lib::billboard::quadCorner;
import package::lib::splatSilhouette::splatNdc;
import package::lib::splatSilhouette::splatAxes;
import package::lib::splatSilhouette::splatCutSq;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;
import package::milkyWay::field::hiiSplat::shadeCommon::hiiNearFadeActive;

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

  var out: HiiSplatOut;
  out.instCut = vec2<u32>(inst, 0u);
  out.corner = corner;

  // A component the eye has flown inside fades to nothing rather than
  // shading its fullscreen-fallback quad (splatSilhouette.wesl's SPLAT_CUT)
  // at full cost. GUARD: start <= end or start <= 0 disables the fade.
  let fadeStart = uniforms.youngStars.z;
  let fadeEnd = uniforms.youngStars.w;
  if (hiiNearFadeActive(fadeStart, fadeEnd)) {
    let fade = smoothstep(fadeEnd * boundRadius, fadeStart * boundRadius, length(rel));
    if (fade <= 0.0) {
      // Same degenerate off-clip-volume corner splatSilhouette.wesl's own
      // fully-behind-camera branch collapses to: zero fragments.
      out.ndc = vec2<f32>(2.0, 2.0);
      out.pos = vec4<f32>(out.ndc, 0.0, 1.0);
      return out;
    }
  }

  let axes = splatAxes(comps[inst].invCovDiagonal, comps[inst].invCovOffDiagonal, boundRadius, camRight, camUp, camFwd);
  // Every fragment multiplier but the texture terms, which average 1 but peak
  // at STAR_GRAIN_GAIN (8) per resolved octave, 512 over three. So the cut also
  // drops an association's outlying grains, not only sub-floor haze: accepted.
  let color = comps[inst].color;
  let density = abs(comps[inst].amplitude) * max(color.r, max(color.g, color.b))
    * uniforms.eye.w * uniforms.debugView.w;
  let cutSq = splatCutSq(axes, boundRadius, density, uniforms.camRight.w);
  out.instCut.y = bitcast<u32>(cutSq);
  let ndc = splatNdc(
    corner,
    vec3<f32>(viewX, viewY, viewDepth),
    boundRadius,
    axes,
    sqrt(cutSq),
    uniforms.frustum,
    uniforms.perf.x,
    2.0 / uniforms.counts2.zw,
  );
  out.pos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
