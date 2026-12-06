// dustExtinction/io.wesl — the uniform block fragment.wesl and dustExtinctionRenderer.ts agree on
// (packDustExtinctionUniforms packs it by hand-literal index; its parity test pins the offsets).
// The varyings are fullscreenTri's FullscreenOut.

struct DustExtinctionUniforms {
  // The NEAR0 slab's inverse view-projection, for sceneRayDir.
  invViewProj: mat4x4<f32>,
  invModelMatrix: mat4x4<f32>,
  cameraPosWorld: vec3<f32>,
  pxPerRad: f32,
  // log1p(levelMax) of the base texture's mips 0..2 (pyramid levels base..base+2), and of level 0,
  // the region's: codes decode as expm1(value · logPeak), each level on its own scale.
  mipLogPeaks: vec4<f32>,
  regionLogPeak: f32,
  baseVoxelMpc: f32,
  // March steps per ray (an integer, exact in f32).
  steps: f32,
  // settings.interstellarDust.extinctionDensityScale.
  densityScale: f32,
};
