// bodyGlint/vertex.wesl — billboard vertex stage for the black-hole markers.
//
// Each marker is one brightness-scaled additive point sprite. Close sibling of
// 'starPoints/vertex.wesl': same thin additive pipeline, same 'lib/camera' +
// 'lib/billboard' helpers, same camera-relative f64-rebase seam owned by the
// layer. (Scene bodies draw as star points.)
//
// ## Bindings
//
// '@group(0) @binding(0)' holds the bare 80-byte 'CameraUniforms' prefix from
// 'lib/camera.wesl' (viewProj + viewportPx + two pad floats) — no
// renderer-specific tail, because per-marker tint and brightness ride in the
// instance attributes.
//
// ## Attribute layout (stepMode 'instance', stride 28 bytes)
//
//   @location(0) position:   vec3<f32>  — marker position, offset 0.
//   @location(1) color:      vec3<f32>  — tint (linear RGB), offset 12.
//   @location(2) brightness: f32        — marker brightness after fades, offset 24.
//
// Positions are f32, but the caller ('blackHoleMarkerPass') hands them in already
// CAMERA-RELATIVE (anchor - eye, folded eye offset into 'viewProj' via
// 'rebaseViewProj'), both in f64, before upload — the same catastrophic-
// cancellation dodge 'starPoints' documents at length.
//
// ## Size + brightness
//
// The point grows and brightens with its brightness: 'brightness' arrives in
// [0, 1], the size ramp maps it to a 2..8 px radius, and the tint is
// premultiplied by brightness so a faded marker adds no light.

import package::bodies::bodyGlint::io::VSOut;
import package::lib::camera::CameraUniforms;
import package::lib::camera::worldToClip;
import package::lib::billboard::quadCorner;
import package::lib::billboard::expandBillboardScreen;

@group(0) @binding(0) var<uniform> camera: CameraUniforms;

@vertex
fn vs(
  @builtin(vertex_index) vertexIndex: u32,
  @location(0) position: vec3<f32>,
  @location(1) color: vec3<f32>,
  @location(2) brightness: f32,
) -> VSOut {
  let center = worldToClip(camera, position);
  let corner = quadCorner(vertexIndex);

  // Brighter marker -> bigger dot. Base 2 px so even the dimmest stays legible.
  let sizePx = clamp(2.0 + 6.0 * brightness, 2.0, 8.0);

  let offset = expandBillboardScreen(camera, center, sizePx, corner);

  var out: VSOut;
  out.clip = center + vec4<f32>(offset, 0.0, 0.0);

  // No clip-z clamp here — see 'starPoints/vertex.wesl' for why.

  out.uv = corner;
  // Premultiply the tint by brightness: the fragment then stays identical to
  // the star-point soft-dot, and a zero-brightness glint contributes no light.
  out.color = color * brightness;
  return out;
}
