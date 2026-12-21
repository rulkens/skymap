// aurora/bandPreview/fragmentStrip.wesl — the stage shown: the fine fluid's vorticity as two
// colours over a dark middle (orange turns clockwise as drawn, blue anticlockwise), the dye,
// which is the curtains' light, in green, a ring at
// each seeded vortex's core radius with a dot at its centre, and a 1000 km bar. The vortices
// are marked where they were seeded: later stages have carried them on.

import package::aurora::io::VORTICITY_TOP;
import package::aurora::bandPreview::io::Preview;
import package::aurora::bandPreview::io::StripOut;
import package::aurora::bandPreview::io::shownStage;
import package::aurora::bandPreview::io::stripHeightPx;

const BACKGROUND: vec3<f32> = vec3<f32>(0.012, 0.012, 0.014);
const TURNS_ONE_WAY: vec3<f32> = vec3<f32>(0.26, 0.11, 0.015);
const TURNS_OTHER_WAY: vec3<f32> = vec3<f32>(0.02, 0.10, 0.26);
// The curtains' light at FOOTPRINT_TOP.
const LIGHT: vec3<f32> = vec3<f32>(0.03, 0.2, 0.07);
const MARK: vec3<f32> = vec3<f32>(0.3, 0.3, 0.3);
const SCALE_BAR_KM: f32 = 1000.0;
// The bar's inset from the strip's lower left corner, CSS pixels.
const SCALE_BAR_INSET: vec2<f32> = vec2<f32>(14.0, 12.0);

@group(0) @binding(0) var<uniform> preview: Preview;
// AuroraBand.footprint: r the dye, g the vorticity (aurora/io.wesl).
@group(0) @binding(1) var bandFootprint: texture_3d<f32>;
// Trilinear, repeating round the tile.
@group(0) @binding(2) var wrapSampler: sampler;

// 1 on a line 'width' CSS pixels wide whose axis is 'distancePx' target pixels away,
// feathered over a target pixel.
fn stroke(distancePx: f32, width: f32) -> f32 {
  let halfPx = 0.5 * width * preview.pixelRatio;
  return 1.0 - smoothstep(halfPx - 0.5, halfPx + 0.5, abs(distancePx));
}

@fragment
fn fs(in: StripOut) -> @location(0) vec4<f32> {
  let stage = (shownStage(preview) + 0.5) / preview.stageCount;
  let texel = textureSampleLevel(bandFootprint, wrapSampler, vec3<f32>(in.tile, stage), 0.0);
  let coded = texel.g * 2.0 - 1.0;
  var rgb = BACKGROUND + abs(coded) * select(TURNS_OTHER_WAY, TURNS_ONE_WAY, coded > 0.0)
    + LIGHT * min(texel.r * texel.r * 4.0, 1.0);

  let cell = in.tile * preview.size;
  let pixelsPerCell = preview.zoom * preview.stripWidthPx / preview.size.x;
  for (var index = 0u; index < preview.vortexCount; index += 1u) {
    let vortex = preview.vortices[index];
    var offset = cell - vortex.xy;
    offset.x -= preview.size.x * round(offset.x / preview.size.x);
    let fromCentrePx = length(offset) * pixelsPerCell;
    let mark = max(stroke(fromCentrePx - vortex.z * pixelsPerCell, 1.5), stroke(fromCentrePx, 5.0));
    let hue = select(TURNS_OTHER_WAY, TURNS_ONE_WAY, vortex.w > 0.0);
    rgb = mix(rgb, 0.4 * MARK + 1.2 * hue, 0.8 * mark);
  }

  let stripPx = vec2<f32>(preview.stripWidthPx, stripHeightPx(preview));
  // From the bar's left end, y up from its axis.
  let barPx = vec2<f32>((in.tile.x - preview.pan) * preview.zoom, 1.0 - in.tile.y) * stripPx
    - SCALE_BAR_INSET * preview.pixelRatio;
  let barLengthPx = SCALE_BAR_KM / preview.cellKm * pixelsPerCell;
  let alongBar = step(0.0, barPx.x) * step(barPx.x, barLengthPx);
  let ends = max(stroke(barPx.x, 2.0), stroke(barPx.x - barLengthPx, 2.0)) * stroke(barPx.y, 9.0);
  rgb = mix(rgb, MARK, max(stroke(barPx.y, 2.0) * alongBar, ends));
  // A hairline along the strip's top edge sets it off from the scene.
  rgb = mix(rgb, 0.25 * MARK, stroke(in.tile.y * stripPx.y, 2.0));
  return vec4<f32>(rgb, 1.0);
}
