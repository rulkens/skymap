// eye/io.wesl — the eye renderer's uniforms and varyings; the byte layout is a contract with TS.
// Millimetres in the eye's own frame: cornea apex at the origin, +z out along the optical axis,
// +y up (the model's frame, packages/eye-bench/scripts/blender/whole_eye.py). The CPU rebases
// the camera into it, so nothing here is ever far from the origin.
//
// Byte layout (uniform address space), 544 bytes, packed by `createEyeRenderer` (parity test):
//   0..63    viewProj     (mat4x4<f32>, eye mm to clip)
//   64..75   cameraPosMm  (vec3<f32>)
//   76..79   endFadeMm    (f32: how far before their far ends the muscles, nerve and annulus
//                          dissolve, mm; 0 none; clip.wesl `endFaded`)
//   80..87   irisMargin   (vec2<f32>: the pupil margin's roll, a torus: its tube's centre z and radius)
//   88..95   lensFront    (vec2<f32>: the lens front sphere's centre z and radius)
//   96..111  pupil        (vec4<f32>: its radius at the iris, the iris root's radius, the remap
//                          tables' entries per mm, 1 when the iris relief casts shadows, else 0
//                          (iris.wesl `reliefShadowsOn`))
//   112..351 irisSegments (15 x vec4<f32>: the remap tables (`irisRemapTables`), entries evenly
//                          from the pupil to the root, one segment per vec4 so a lookup is one
//                          read: front height at its two ends, then the tissue's rest radius there)
//   352..367 envLight     (vec4<f32>: cos and sin of the environment's turn about +y, its exposure
//                          scale, 1 when the environment lights the eye and 0 for the windows)
//   368..511 envIrradiance (9 x vec4<f32>: rgb weights of the SH irradiance terms, exposed;
//                          `environmentIrradianceTerms`)
//   512..527 clipPlane    (vec4<f32>: the cut, unit normal xyz and offset w in mm; all zero for none, clip.wesl)
//   528..543 cutEdge      (vec4<f32>: the cut's rounded lip and ghost widths in mm, all zero a crisp
//                          edge (`EYE_CUT_EDGES`, clip.wesl); 1 when the cut's clear sections
//                          refract (refraction.wesl `refracting`), else 0; 1 while the muscles
//                          draw, so their baked occlusion shades the globe (light.wesl
//                          `ambientOcclusion`), else 0)

struct EyeUniforms {
  viewProj: mat4x4<f32>,
  cameraPosMm: vec3<f32>,
  endFadeMm: f32,
  irisMargin: vec2<f32>,
  lensFront: vec2<f32>,
  pupil: vec4<f32>,
  irisSegments: array<vec4<f32>, 15>,
  envLight: vec4<f32>,
  envIrradiance: array<vec4<f32>, 9>,
  clipPlane: vec4<f32>,
  cutEdge: vec4<f32>,
};

// Declared once here, so the optics module can read the iris tables in place.
@group(0) @binding(0) var<uniform> eye: EyeUniforms;

struct EyeVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
};

// The ciliary body's varyings (vertexCiliary.wesl): `process` is a vertex's height above the
// processes' floor and its distance behind the iris root, mm (`ciliaryProcessCoords`).
struct EyeCiliaryVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) process: vec2<f32>,
};

// A fibrous part's varyings (vertexFibre.wesl): `fibre.xyz` as `muscleFibreFrames` writes it, `w`
// the vertex's melt into the sclera (`tendonMelt`); `occlusion` as in EyeOccludedVertexOut;
// `farEndMm` the mm along to the muscle's far end (`muscleFarEndMm`).
struct EyeFibreVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) fibre: vec4<f32>,
  @location(3) occlusion: vec2<f32>,
  @location(4) farEndMm: f32,
};

// An occluded part's varyings (vertexOccluded.wesl): `occlusion` is the baked ambient occlusion
// without the muscles and with them (`EyeSurface.occlusion`, light.wesl `ambientOcclusion`).
struct EyeOccludedVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) occlusion: vec2<f32>,
};
