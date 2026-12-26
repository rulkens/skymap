// aurora/bandPreview/vertexStrip.wesl — the strip's quad along the view's bottom: the stretch
// of the tile the zoom shows.

import package::aurora::bandPreview::io::Preview;
import package::aurora::bandPreview::io::StripOut;
import package::aurora::bandPreview::io::stripClip;

@group(0) @binding(0) var<uniform> preview: Preview;

@vertex
fn vs(@builtin(vertex_index) vertexIndex: u32) -> StripOut {
  var corners = array<vec2<f32>, 6>(
    vec2<f32>(0.0, 0.0), vec2<f32>(1.0, 0.0), vec2<f32>(0.0, 1.0),
    vec2<f32>(0.0, 1.0), vec2<f32>(1.0, 0.0), vec2<f32>(1.0, 1.0),
  );
  var out: StripOut;
  let shown = corners[vertexIndex] / vec2<f32>(preview.zoom, 1.0);
  out.tile = shown + vec2<f32>(preview.pan, 0.0);
  out.clip = vec4<f32>(stripClip(preview, shown * preview.size), 0.0, 1.0);
  return out;
}
