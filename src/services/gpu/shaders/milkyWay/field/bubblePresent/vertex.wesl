// bubblePresent/vertex.wesl — camera-facing quad vertex stage, one per
// bubble/cavity placement (io.wesl's own header). Offsets purely along
// camRight/camUp so the corner offset can never change viewDepth.

import package::milkyWay::field::bubblePresent::io::{VsOut, SHELL_OUTER};
import package::lib::billboard::quadCorner;
import package::lib::camera::ndcFromTangent;
import package::milkyWay::field::io::uniforms;

@vertex
fn vs(
  @builtin(vertex_index) vertexIndex: u32,
  @location(0) centerAndRadius: vec4<f32>,
  @location(1) kind: f32,
) -> VsOut {
  // Scaled so |uv| == 1 stays at the placement's radius while the quad also
  // covers the band's outer falloff.
  let corner = quadCorner(vertexIndex) * (1.0 + SHELL_OUTER);
  let center = centerAndRadius.xyz;
  let radius = centerAndRadius.w;

  let eye = uniforms.eye.xyz;
  let camRight = uniforms.camRight.xyz;
  let camUp = uniforms.camUp.xyz;
  let camFwd = uniforms.camFwd.xyz;

  var out: VsOut;
  out.kind = kind;
  out.uv = corner;

  let rel = center - eye;
  let viewDepth = dot(rel, camFwd);
  let viewX = dot(rel, camRight) + corner.x * radius;
  let viewY = dot(rel, camUp) + corner.y * radius;

  // Behind the camera: collapse the quad rather than let the divide scatter a corner across the screen.
  if (viewDepth < 1e-3) {
    out.pos = vec4<f32>(2.0, 2.0, 0.0, 1.0);
    return out;
  }
  out.pos = vec4<f32>(ndcFromTangent(vec2<f32>(viewX, viewY) / viewDepth, uniforms.frustum), 0.0, 1.0);
  return out;
}
