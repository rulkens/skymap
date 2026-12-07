// dustMap/vertex.wesl — silhouette-quad vertex stage for the dust column-
// accumulation pass: one instanced quad per dust component, same geometry
// as fieldSplat/vertex.wesl (lib/splatSilhouette) — a dust component is a
// Gaussian with a boundRadius like any emission component, so the same
// per-axis tangent-cone footprint applies unchanged.

import package::milkyWay::field::dustMap::io::DustMapOut;
import package::lib::billboard::quadCorner;
import package::lib::splatSilhouette::splatNdc;
import package::lib::splatSilhouette::splatAxes;
import package::milkyWay::field::dustMap::cut::dustCutSq;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32, @builtin(instance_index) inst: u32) -> DustMapOut {
  let corner = quadCorner(vertexIndex);
  // counts.y is dustOffset (== the emission count, since dust is appended
  // last — see io.wesl's layout comment): this draw's own instance index is
  // relative to the dust slice, not 'comps' as a whole.
  let dustOffset = u32(uniforms.counts.y);
  let compIndex = dustOffset + inst;
  let center = comps[compIndex].center;
  let boundRadius = comps[compIndex].boundRadius;

  let eye = uniforms.eye.xyz;
  let camRight = uniforms.camRight.xyz;
  let camUp = uniforms.camUp.xyz;
  let camFwd = uniforms.camFwd.xyz;

  // View-space offset of the centre: viewDepth along the gaze, viewX/viewY across it.
  let rel = center - eye;
  let viewDepth = dot(rel, camFwd);
  let viewX = dot(rel, camRight);
  let viewY = dot(rel, camUp);

  var out: DustMapOut;
  let axes = splatAxes(
    comps[compIndex].invCovDiagonal,
    comps[compIndex].invCovOffDiagonal,
    boundRadius,
    camRight,
    camUp,
    camFwd,
  );
  // Carving covers every component from dustNoise.z (cloudOffset) on.
  let carved = uniforms.dustCarve.x > 0.0 && inst >= u32(uniforms.dustNoise.z);
  let cutSq = dustCutSq(axes, boundRadius, comps[compIndex].amplitude, carved);
  out.instCut = vec2<u32>(inst, bitcast<u32>(cutSq));
  // The dust map's own size: its height rides counts2.y, its width follows
  // from the frustum's aspect (square texels).
  let frustum = uniforms.frustum;
  let mapSizePx = uniforms.counts2.y * vec2<f32>((frustum.y - frustum.x) / (frustum.w - frustum.z), 1.0);
  let ndc = splatNdc(
    corner,
    vec3<f32>(viewX, viewY, viewDepth),
    boundRadius,
    axes,
    sqrt(cutSq),
    frustum,
    uniforms.perf.x,
    2.0 / mapSizePx,
  );
  out.pos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
