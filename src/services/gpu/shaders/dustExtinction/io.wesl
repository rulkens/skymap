// dustExtinction/io.wesl — the uniform block fragment.wesl and dustExtinctionRenderer.ts agree on
// (packDustExtinctionUniforms packs it by hand-literal index; its parity test pins the offsets).
// The varyings are fullscreenTri's FullscreenOut.

struct DustExtinctionUniforms {
  // The NEAR0 slab's inverse view-projection, for sceneRayDir.
  invViewProj: mat4x4<f32>,
  invModelMatrix: mat4x4<f32>,
  cameraPosWorld: vec3<f32>,
  pxPerRad: f32,
  // The sidecar's codeTop, ZGR23 per pc: the bake codes every level against it on a cube root
  // (the slot refuses any other curve), region and base mips alike, so any read decodes as
  // codeTop · value³.
  codeTop: f32,
  baseVoxelMpc: f32,
  // March steps on a ray as long as the support radius, the most any ray takes (an integer, exact
  // in f32).
  steps: f32,
  // settings.interstellarDust.extinction.densityScale.
  densityScale: f32,
  // DUST_SUPPORT_RADIUS_PC in Mpc: the map's sphere around the Sun, the world origin.
  supportRadiusMpc: f32,
};
