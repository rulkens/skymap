// aurora/bandPreview/fragmentLines.wesl — a line with an edge feathered over a pixel,
// premultiplied for the pipeline's "over" blend.

import package::aurora::bandPreview::io::LineSet;
import package::aurora::bandPreview::io::LineOut;

@group(0) @binding(5) var<uniform> lines: LineSet;

@fragment
fn fs(in: LineOut) -> @location(0) vec4<f32> {
  let coverage = 1.0 - smoothstep(in.halfPx - 0.5, in.halfPx + 0.5, abs(in.across));
  return vec4<f32>(lines.rgb * coverage, coverage);
}
