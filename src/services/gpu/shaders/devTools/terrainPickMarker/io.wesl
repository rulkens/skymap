// terrainPickMarker/io.wesl — uniforms for the terrain-pick debug
// marker. Everything here is in EYE-RELATIVE body-fixed METRES, the same
// frame 'surfaceTile/vertex.wesl' hands its own positions to the same 'vp', so
// the marker's analytic depth and the drawn terrain's depth are commensurable.
//
// 'vp' is the body-m slab's own view-projection, uploaded unchanged: body rows
// build it about the eye, so it already carries no world translation and the
// f32 cancellation 'lib/analyticSphere.wesl's depth section warns about cannot
// arise -- there is no large magnitude left to subtract.

struct TerrainPickMarkerUniforms {
  vp: mat4x4<f32>,
  centreRelEyeM: vec3<f32>,
  radiusM: f32,
  camRight: vec3<f32>,
  _pad0: f32,
  camUp: vec3<f32>,
  _pad1: f32,
};

// Slack on the exact silhouette extent 'vertex.wesl' computes. The quad is
// SCREEN-aligned while the silhouette cone is centred on the direction to the
// marker, so an off-axis marker's disc is an ellipse on that plane -- half a
// field of view of obliquity is the worst case, and this covers it.
const QUAD_MARGIN: f32 = 1.5;

// Ceiling on sin(silhouette half-angle) = radiusM / range. The radius is a
// USER-SET world size now, so it is no longer small against the range; the pass
// refuses to draw with the eye inside the sphere, and this bounds the quad over
// the last stretch approaching that, where the exact extent runs away.
const MAX_SIN_THETA: f32 = 0.85;

struct MarkerVSOut {
  @builtin(position) clip: vec4<f32>,
  // The quad corner in eye-relative metres: the eye sits at the origin of this
  // frame, so this interpolant IS the ray, before normalizing per fragment.
  @location(0) rayM: vec3<f32>,
};
