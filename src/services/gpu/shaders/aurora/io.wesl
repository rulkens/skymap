// aurora/io.wesl — shared between the aurora march's vertex and fragment stages.

// The band footprint texture holds its value over this, so 1 is the brightest a knot is kept.
const FOOTPRINT_TOP: f32 = 2.0;
// How much of a stretch's stages the slow swing plays through; the rest is set by its activity.
const SWING_SHARE: f32 = 0.4;
// The footprint texture's second channel holds the fine fluid's vorticity (per step, signed)
// as 0.5 + 0.5 * sign * sqrt(size over this): a debug channel, read by the band preview only.
const VORTICITY_TOP: f32 = 0.25;
// The fine fluid's cells, which are the footprint's texels, per band cell each way
// (BAND_FINE_CELLS).
const FINE_CELLS: f32 = 2.0;
// Its third channel: the distance to the nearest dye, over this many of its texels
// (BAND_DYE_REACH_TEXELS); 1 where there is none that near.
const DYE_REACH_CELLS: f32 = 64.0;
// Dye fainter than this share of FOOTPRINT_TOP is stored as none, so that distance bounds
// all the light there is.
const DYE_FLOOR: f32 = 0.002;

struct VSOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) uv: vec2<f32>,
}

// Mirrored byte-for-byte by auroraRenderer.ts (352 bytes; the offset table is in its header).
// Everything is in Earth's BODY-FIXED axes and km; the ray is
// 'rayBase + uv.x * rayAcrossU + uv.y * rayAcrossV', composed in f64 on the CPU so no inverse
// view-projection is narrowed to f32 here.
struct AuroraUniforms {
  rayBase: vec3<f32>,
  earthRadiusKm: f32,
  rayAcrossU: vec3<f32>,
  intensity: f32,
  rayAcrossV: vec3<f32>,
  // A code from AURORA_DEBUG_VIEWS (the VIEW_ constants in fragment.wesl).
  debugView: f32,
  camPosKm: vec3<f32>,
  // The pleat strip's full width across a curtain.
  stripAcrossKm: f32,
  // The km frame of the row that stamped the sampled depth ('lib/sceneDepthRay.wesl').
  depthInvMvp: mat4x4<f32>,
  depthCamPosKm: vec3<f32>,
  // How far the pleats have slid along every curtain, in strip lengths.
  driftStrips: f32,
  // CurtainLoop: first phase, second phase, second weight; then the blue-noise slice to read.
  curtainLoop: vec4<f32>,
  greenRgb: vec3<f32>,
  // The height profiles' range, which is also the shell the march runs through.
  shellBottomKm: f32,
  fringeRgb: vec3<f32>,
  shellTopKm: f32,
  redRgb: vec3<f32>,
  // OVAL_BAND_SECTORS.
  sectors: f32,
  // The radii Earth's transmittance LUT was baked between ('atmosphere/scattering.wesl').
  airBottomKm: f32,
  airTopKm: f32,
  // BandMotion: the stages' swing 0..1, and the pattern's slide round the oval in tiles.
  bandSwing: f32,
  bandDriftTiles: f32,
  // The band textures' size in texels (around, across, stages); a texel is bandCellKm square.
  bandSize: vec3<f32>,
  bandCellKm: f32,
  // Tiles of the band pattern round one oval.
  bandTiles: f32,
  // SheetLight.
  strandGain: f32,
  brightness: f32,
  // OvalFrame per hemisphere, north then south; xyz used.
  ovalCentre: array<vec4<f32>, 2>,
  ovalEast: array<vec4<f32>, 2>,
  ovalNorth: array<vec4<f32>, 2>,
}
