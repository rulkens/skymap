// lib/camera.wesl — byte-layout contract (exceeds the usual header budget on
// that basis): shared camera uniform layout + projection helpers.
//
// Every renderer that touches world space ends up writing the same
// half-dozen lines: 'u.viewProj * vec4<f32>(p, 1.0)' to land in clip
// space, 'length(u.camPosWorld - p)' for an apparent-size factor, and
// so on. Centralising the uniform-struct prefix and the helper
// functions lets us:
//
//   1. Audit the camera math in one place — when something looks
//      foreshortened wrong, there is exactly one definition of
//      'worldToClip' to blame.
//   2. Reuse the same byte layout across renderers, so a future
//      "shared per-frame camera UBO bound at @group(2)" refactor only
//      has to touch the CPU-side uploader, not the WGSL.
//   3. Give human reviewers a hook: any new renderer should import
//      from here rather than rolling its own viewProj wiring.
//
// ## Why this is so MINIMAL
//
// The rejected alternative was a much wider CameraUniforms with
// separate 'view' + 'proj' matrices, plus 'kPerZ', 'dpr', 'timeSec',
// etc. The actual renderer Uniforms structs argue against it:
//
//   - None of the camera-consuming renderers uses 'view' or 'proj'
//     separately; all of them only need the combined 'viewProj'.
//   - 'kPerZ' and 'dpr' are not in any uniform struct.
//   - 'cameraPos' (under various spellings: 'camPosWorld',
//     'cameraPosWorld', 'camPos') lives at WILDLY different byte
//     offsets across renderers — points puts six other f32/u32
//     fields between 'viewport' and 'camPosWorld'; quads/texturedDisks
//     pad those slots out with explicit '_pad0/_pad1'. Forcing all
//     of them onto the same prefix would mean rewriting the
//     points uniform layout purely to satisfy a
//     shared struct, with no functional benefit. The guardrail
//     'fields used by only one renderer stay renderer-specific'
//     applies a fortiori when the placement of a field varies
//     between renderers.
//   - 'filaments' has no camera position at all — its quads only
//     need 'viewProj' for endpoint projection.
//
// What IS universal across the camera-consuming renderers (everything
// except 'toneMap', which is a fullscreen pass without world-space
// math) is the prefix:
//
//   offset 0:  mat4x4<f32> viewProj   (64 B)
//   offset 64: vec2<f32>   viewportPx (8 B)
//   offset 72: f32         pxPerRad   (4 B; the view's focal term)
//   offset 76: f32         _pad0      (4 B; reserves the 16-B-align
//                                       slot used by every renderer
//                                       between 'viewport' and the
//                                       next vec3-aligned member).
//   total: 80 bytes.
//
// 'cameraPos' is therefore NOT in CameraUniforms; the helpers that
// need it ('worldEyeDepth') take it as an explicit 'vec3<f32>'
// parameter so renderers can continue to put it wherever their own
// layout demands.
//
// ## pxPerRad — why the focal term is in the prefix
//
// Pixels per radian along y, 'viewportPx.y / (2 · tan(fovY/2))' for a
// symmetric frustum and tangent-exact for an asymmetric one (the CPU
// twin is 'FrameView.drawPxPerRad'). Screen-size math used to
// reconstruct it from 'viewportPx.y · 0.5' alone, which silently
// assumes fovY = 90 degrees; a dome face or a VR eye with its own fov
// then sized rings and labels by the CANVAS fov. Carrying the term
// per view is what makes 'worldLenToPx' correct for every view.
//
// ## Byte layout (canonical)
//
// Renderers extending CameraUniforms (e.g. 'struct Uniforms { cam:
// CameraUniforms, brightness: f32, ... }') get:
//
//   0..63:  viewProj
//   64..71: viewportPx
//   72..75: pxPerRad
//   76..79: _pad0
//   80..  : renderer-specific fields, naturally 16-B aligned.
//
// The trailing pad is NOT decorative — it reserves the slot the
// existing renderers' Uniforms structs already use to round
// 'viewport + 8B' up to a vec3<f32> alignment boundary at offset 80.
// Without it, a renderer extending 'cam: CameraUniforms' with a
// vec3 next field would silently insert implicit padding that the
// CPU side might not match. Naming the bytes makes the JS-side
// upload obvious and grep-able.

struct CameraUniforms {
  viewProj:   mat4x4<f32>,
  viewportPx: vec2<f32>,
  pxPerRad:   f32,
  _pad0:      f32,
};

// The camera prefix alone: renderers whose per-draw state rides instance attributes.
struct CameraOnlyUniforms {
  cam: CameraUniforms,
};

// The prefix plus the camera's world position and the pixels-per-radian factor, at
// offsets 80 and 92 (96 bytes): what a billboard needs to derive its apparent size.
struct CameraPosUniforms {
  cam: CameraUniforms,
  camPosWorld: vec3<f32>,
  pxPerRad: f32,
};

// ── worldToClip ─────────────────────────────────────────────────────
//
// The single most-repeated camera operation: take a world-space point
// and produce its homogeneous clip-space coordinate. Every vertex
// stage that places anything by world position calls this once
// (sometimes twice, e.g. filaments projects two endpoints; quads
// projects center + a 'celestial-north' epsilon offset).
//
// Why pass 'cam' rather than capture a free-standing 'u'? WESL has
// no global state — the helper module can't see the renderer's
// '@group(0) @binding(0) var<uniform> u' binding. Taking 'cam' as a
// parameter means the helper is portable to any renderer's binding
// site and to future refactors that put the camera UBO at a
// different group/binding.
//
// Equivalent inline form: 'u.cam.viewProj * vec4<f32>(worldPos, 1.0)'.

fn worldToClip(cam: CameraUniforms, worldPos: vec3<f32>) -> vec4<f32> {
  return cam.viewProj * vec4<f32>(worldPos, 1.0);
}

// ── worldEyeDepth ───────────────────────────────────────────────────
//
// Linear distance from the camera to a world-space point — the
// natural "how far away is this galaxy?" scalar that drives
// apparent-size billboards, thumbnail eligibility, and depth-fade
// gates. Linear (not 1/w) because every consumer multiplies it by
// an angular size or feeds it into a smoothstep — both of which
// expect proportional, not perspective-warped, distances.
//
// Why does 'cam' NOT carry the camera position? See the module
// header — cameraPos placement differs across renderer Uniforms
// structs, so the canonical CameraUniforms struct excludes it. The
// caller passes its renderer-specific 'u.camPosWorld' (or whatever
// it spelled the field) as 'eyeWS' here.
//
// Edge case: if the camera is exactly at worldPos, the returned distance is
// 0. The two known consumers (apparent-size + thumbnail gating)
// already 'max(d, 0.001)' before dividing, so we don't clamp here —
// callers that need it know better than this generic helper how
// small a floor they want.

fn worldEyeDepth(eyeWS: vec3<f32>, worldPos: vec3<f32>) -> f32 {
  return length(eyeWS - worldPos);
}

// ── Frustum-tangent rays ────────────────────────────────────────────
//
// 'frustum' is (tanLeft, tanRight, tanDown, tanUp), signed (io.wesl's
// FieldUniforms.frustum): the tangent at an NDC is the window's centre plus
// ndc times its half-extent, so a lens shift needs no term of its own. For a
// symmetric lens mid is 0 and half is (T*aspect, T), T the VERTICAL
// half-tangent; the 0.5*(a+b) forms keep y bit-identical to ndc.y*T.

fn cameraRayFromNdc(
  ndc: vec2<f32>,
  camRight: vec3<f32>,
  camUp: vec3<f32>,
  camFwd: vec3<f32>,
  frustum: vec4<f32>,
) -> vec3<f32> {
  let mid = 0.5 * (frustum.xz + frustum.yw);
  let half = 0.5 * (frustum.yw - frustum.xz);
  let tangent = mid + ndc * half;
  return normalize(camRight * tangent.x + camUp * tangent.y + camFwd);
}

// The inverse: the NDC a view-space tangent (x/z, y/z) lands on.
fn ndcFromTangent(tangent: vec2<f32>, frustum: vec4<f32>) -> vec2<f32> {
  let mid = 0.5 * (frustum.xz + frustum.yw);
  let half = 0.5 * (frustum.yw - frustum.xz);
  return (tangent - mid) / half;
}

// cameraRayFromNdc from a fullscreen pass's uv ('FullscreenOut.uv' in [0,1],
// y-DOWN, fullscreenTri.wesl's convention): x is the plain [0,1]->[-1,1]
// map, y is flipped once more to recover y-up NDC. No 'eye' parameter:
// callers that need the ray origin read their own uniform.
fn cameraRayFromUv(
  uv: vec2<f32>,
  camRight: vec3<f32>,
  camUp: vec3<f32>,
  camFwd: vec3<f32>,
  frustum: vec4<f32>,
) -> vec3<f32> {
  let ndc = vec2<f32>(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0);
  return cameraRayFromNdc(ndc, camRight, camUp, camFwd, frustum);
}
