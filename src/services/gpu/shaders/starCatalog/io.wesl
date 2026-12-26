// starCatalog/io.wesl — the survey-star pipeline's structs (vertex.wesl,
// fragment.wesl, pickFragment.wesl); StarUniforms is @group(0).
//
// pickPass and pickCode are written only by the pick pipeline, into its OWN uniform buffer;
// the visual draw leaves them zero-init. One flag rather than a second vertex
// module keeps both pipelines on one vertex stage. The pick draw is leaf-only,
// so it leaves aggregateIntensityCap and pxPerRad zero.

import package::lib::camera::CameraUniforms;

struct StarUniforms {
  cam: CameraUniforms,
  sizePx: f32,
  brightness: f32,
  glowOverlap: f32,
  pickPass: u32,
  aggregateIntensityCap: f32,
  pxPerRad: f32,
  // Subtracted from the camera in f64 on the CPU, so the shader never has to.
  focusCenterRelCam: vec3<f32>,
  focusApparentRadiusMpc: f32,
  focusPhysicalRadiusMpc: f32,
  focusBlend: f32,
  pickCode: u32,
};

struct VSOut {
  @builtin(position) clip: vec4<f32>,
  // Corner in circumscribing-triangle space; the unit disc is inscribed, so r2 > 1 is discarded.
  @location(0) uv: vec2<f32>,
  // Linear-RGB spectral tint.
  @location(1) color: vec3<f32>,
  // Source crossfade alpha.
  @location(2) opacity: f32,
  // Peak intensity, scaled so a record's integrated luminance follows its flux
  // (vertex.wesl derives it).
  @location(3) intensity: f32,
  // Pool-absolute record index; the pick fragment packs it, the renderer maps it to an ordinal.
  @location(4) @interpolate(flat) recordIdx: u32,
  // The dust bracket at the record's distance (lib/extinction.wesl's ExtinctionBracket), which
  // fsLinear decodes per fragment; a leaf dims in the vertex stage and leaves it unread.
  @location(5) @interpolate(flat) dustNear: u32,
  @location(6) @interpolate(flat) dustBlend: f32,
  // The ceiling on the dimmed peak: the aggregates' Fog cap, a leaf's own peak (no cap).
  @location(7) @interpolate(flat) peakCap: f32,
};
