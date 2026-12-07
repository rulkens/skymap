// mcpm/camera.wesl — the voxel-space camera the mcpm screen-space passes share, plus the
// forward projection that is the EXACT inverse of fragment.wesl's ray setup. A splat or a
// point overlay that derived its own projection would drift off the raymarch it sits over
// with nothing on screen to say which of the two moved.
//
// 'camRight'/'camUp'/'camForward' are UNIT vectors here; fragment.wesl's own TraceView
// pre-scales its copies by tan(fovY/2) (and aspect), which is why this struct carries the
// two scalars separately instead. UNITS: camVoxel in voxels, screen in pixels.

struct McpmCamera {
  camVoxel: vec3<f32>,
  tanHalfFov: f32,
  camRight: vec3<f32>,
  aspect: f32,
  camUp: vec3<f32>,
  screenWidth: f32,
  camForward: vec3<f32>,
  screenHeight: f32,
};

// Returns (ndc.x, ndc.y, depth). 'depth' is the distance along camForward and is <= 0 for
// a point at or behind the eye plane, where the two ndc lanes are meaningless: the divide
// flips their sign and folds the point back into view, so every caller must test it.
fn voxelToNdc(cam: McpmCamera, voxelPos: vec3<f32>) -> vec3<f32> {
  let fromEye = voxelPos - cam.camVoxel;
  // Unpacked for 'dot' on Firefox's Metal backend (RENDERER.md, "packed vec3 on Metal").
  let camForward = cam.camForward;
  let camRight = cam.camRight;
  let camUp = cam.camUp;
  let depth = dot(fromEye, camForward);
  let ndcX = dot(fromEye, camRight) / (depth * cam.tanHalfFov * cam.aspect);
  let ndcY = dot(fromEye, camUp) / (depth * cam.tanHalfFov);
  return vec3<f32>(ndcX, ndcY, depth);
}
