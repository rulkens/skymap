// labels3d/vertex.wesl — shared world-geometry text vertex stage: places
// each glyph on its label's per-instance arc (center/plane/radius/
// repeatCount, read from the labels[] storage buffer). 'binormal' is
// evaluated ONCE per glyph so every corner shares one flat basis — a
// chording approximation, negligible at MSDF glyph scale.
//
// Sign derivation (load-bearing, see Label3DArcPlacement's docblock): glyphs
// anchor at 'theta = startAngle + repeatAngle - arcRad', not '+', so text
// reads left-to-right rather than mirrored — this depends on the exact
// order of 'binormal = cross(planeNormal, referenceDir)'.

import package::labels3d::io::Uniforms;
import package::labels3d::io::Label3DData;
import package::labels3d::io::VsIn;
import package::labels3d::io::VsOut;
import package::lib::camera::worldToClip;

// Atlas em pixel size — must match 'ATLAS_FONT_SIZE' in src/data/fonts.ts
// (mirrors labels/vertex.wesl's identical constant).
const ATLAS_EM_PX: f32 = 84.0;
const TAU: f32 = 6.283185307179586;

@group(0) @binding(0) var<uniform> uniforms: Uniforms;
@group(0) @binding(1) var<storage, read> labels: array<Label3DData>;

@vertex
fn vs(input: VsIn) -> VsOut {
  let label = labels[input.labelIndex];
  let mpcPerAtlasPx = label.emMpc / ATLAS_EM_PX;

  // Unpacked for 'cross' on Firefox's Metal backend (RENDERER.md, "packed vec3 on Metal").
  let planeNormal = label.planeNormal;
  let referenceDir = label.referenceDir;
  let binormal = cross(planeNormal, referenceDir);
  let repeatAngle = f32(input.repeatIndex) * TAU / f32(label.repeatCount);
  // Only 'localOffset' feeds the anchor angle, never 'corner' — keeps one
  // glyph on one flat basis (see module header).
  let arcRad = input.localOffset.x * mpcPerAtlasPx / label.radiusMpc;
  let theta = label.startAngleRad + repeatAngle - arcRad;
  // Negated to match the atlas Y-down -> world-up convention (labels/vertex.wesl's cornerAtlasPx.y).
  let lat = -input.localOffset.y * mpcPerAtlasPx / label.radiusMpc;

  let dir = cos(theta) * referenceDir + sin(theta) * binormal;
  let tangent = -sin(theta) * referenceDir + cos(theta) * binormal;
  let xAxis = -tangent;
  let yAxis = planeNormal;

  let cornerX = input.corner.x * input.localSize.x * mpcPerAtlasPx;
  let cornerY = input.corner.y * input.localSize.y * mpcPerAtlasPx;
  let center = label.center + label.radiusMpc * (dir + lat * yAxis);
  let world = center + xAxis * cornerX - yAxis * cornerY;

  var out: VsOut;
  out.pos = worldToClip(uniforms.cam, world);
  out.uv = mix(input.uvRect.xy, input.uvRect.zw, input.corner);
  out.color = vec4<f32>(label.color.rgb * label.fadeAlpha, label.color.a * label.fadeAlpha);
  out.fontIndex = input.fontIndex;
  return out;
}
