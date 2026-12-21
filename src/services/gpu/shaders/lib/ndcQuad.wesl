// lib/ndcQuad.wesl — vertex output of the camera-basis-ray shells (horizonShell,
// lightTime, zoneOfAvoidance): a fullscreen quad whose fragments rebuild their view
// ray from the interpolated NDC.
struct NdcQuadOut {
  @builtin(position) clipPos: vec4<f32>,
  // NDC of this fragment, interpolated linearly across the quad. For a cropped target
  // (zoneOfAvoidance's pick window) it is the canvas NDC the pixel stands for.
  @location(0) ndc: vec2<f32>,
};
