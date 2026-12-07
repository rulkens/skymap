// dustMap/vertex.wesl — silhouette-quad vertex stage for the dust column-
// accumulation pass: one instanced quad per dust component, same geometry
// as fieldSplat/vertex.wesl (lib/splatSilhouette) — a dust component is a
// Gaussian with a boundRadius like any emission component, so the same
// per-axis tangent-cone footprint applies unchanged.

import package::milkyWay::field::dustMap::io::DustMapOut;
import package::lib::billboard::quadCorner;
import package::lib::splatSilhouette::splatNdc;
import package::lib::gaussianIntegral::symmetricTimes;
import package::milkyWay::field::io::uniforms;
import package::milkyWay::field::io::comps;

// dustRenorm[0] — the Larson massPerR2 consume-time scale, GPU-written by
// ringReduce.wesl's csSurvivorSum kernel and read here as read-only storage:
// the CPU never learns it (it depends on which particles the GPU's survival
// filter kept). Declared HERE rather than in io.wesl's shared FieldUniforms:
// this tier's own scale, not a header row every pipeline pays for.
@group(0) @binding(14) var<storage, read> dustRenorm: array<f32>;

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
  out.inst = inst;
  out.invCovDiagonal = comps[compIndex].invCovDiagonal;
  out.invCovOffDiagonal = comps[compIndex].invCovOffDiagonal;
  out.originFromCenter = -rel;
  out.invCovTimesOrigin = symmetricTimes(-rel, out.invCovDiagonal, out.invCovOffDiagonal);
  // The record's amplitude is RAW radius^2-derived mass (placeDust.wesl):
  // the renorm applies here, at splat time, so every other reader of comps
  // still sees the un-renormalized value.
  out.columnAmplitude = comps[compIndex].amplitude * dustRenorm[0];
  let ndc = splatNdc(corner, viewX, viewY, viewDepth, boundRadius, uniforms.frustum, uniforms.perf.x);
  out.pos = vec4<f32>(ndc, 0.0, 1.0);
  out.ndc = ndc;
  return out;
}
