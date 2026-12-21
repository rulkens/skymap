// aurora/bandPreview/vertexLines.wesl — one stage's curtain lines as quads a few pixels wide,
// straight from the bake's points, so they stay crisp at any size of view. Two instances per
// segment: the second is the copy round the periodic axis.

import package::aurora::bandPreview::io::Preview;
import package::aurora::bandPreview::io::LineSet;
import package::aurora::bandPreview::io::LineOut;
import package::aurora::bandPreview::io::shownStage;
import package::aurora::bandPreview::io::stripClip;

// Half the line's width, CSS pixels; the quad is a target pixel wider each side, for the feather.
const HALF_WIDTH: f32 = 0.75;
// distance.wesl's: a segment the fluid has torn is not drawn.
const TORN_CELLS: f32 = 3.0;

@group(0) @binding(0) var<uniform> preview: Preview;
// AuroraBand.linePoints and .lineAttributes.
@group(0) @binding(3) var<storage, read> points: array<vec2<f32>>;
@group(0) @binding(4) var<storage, read> attributes: array<vec4<f32>>;
@group(0) @binding(5) var<uniform> lines: LineSet;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32, @builtin(instance_index) instance: u32) -> LineOut {
  var out: LineOut;
  out.clip = vec4<f32>(2.0, 2.0, 0.0, 1.0);
  out.across = 0.0;
  out.halfPx = 0.0;
  let segment = instance / 2u;
  if (attributes[segment].w < 0.5) {
    return out;
  }
  let stage = u32(round(select(lines.stage, shownStage(preview), lines.stage < 0.0)));
  let first = stage * preview.pointCount + segment;
  var start = points[first];
  var end = points[first + 1u];
  if (distance(start, end) > TORN_CELLS) {
    return out;
  }
  // From the strip's left edge, by the short way round.
  var shift = -preview.pan * preview.size.x;
  shift -= preview.size.x * floor((start.x + shift) / preview.size.x);
  if (instance % 2u == 1u) {
    shift += select(preview.size.x, -preview.size.x, start.x + shift > 0.5 * preview.size.x);
  }
  start.x += shift;
  end.x += shift;

  var corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, -1.0), vec2<f32>(1.0, -1.0), vec2<f32>(0.0, 1.0),
    vec2<f32>(0.0, 1.0), vec2<f32>(1.0, -1.0), vec2<f32>(1.0, 1.0),
  );
  let corner = corners[vertexIndex];
  let toPixels = 0.5 * preview.viewportPx;
  let startPx = stripClip(preview, start) * toPixels;
  let endPx = stripClip(preview, end) * toPixels;
  let span = endPx - startPx;
  let spanLength = length(span);
  if (spanLength <= 0.0) {
    return out;
  }
  let normal = vec2<f32>(-span.y, span.x) / spanLength;
  let halfPx = HALF_WIDTH * preview.pixelRatio + 1.0;
  let atPx = mix(startPx, endPx, corner.x) + normal * corner.y * halfPx;
  out.clip = vec4<f32>(atPx / toPixels, 0.0, 1.0);
  out.across = corner.y * halfPx;
  out.halfPx = halfPx - 1.0;
  return out;
}
