// eye/io.wesl — a byte-layout contract with TS: `EyeUniforms` (544 bytes) is packed by float index
// in `createEyeRenderer` (parity test), plus the varyings. Millimetres in the eye's own frame:
// cornea apex at the origin, +z out along the optical axis, +y up (whole_eye.py's). The CPU rebases
// the camera into it, so nothing here is ever far from the origin.

struct EyeUniforms {
  viewProj: mat4x4<f32>,
  cameraPosMm: vec3<f32>,
  endFadeMm: f32, // where the muscles, nerve and annulus dissolve before their ends; 0 none (clip.wesl)
  irisMargin: vec2<f32>, // the pupil margin's roll, a torus: its tube's centre z and radius
  lensFront: vec2<f32>, // the lens front sphere's centre z and radius
  // The pupil's radius, the iris root's, the remap tables' entries per mm, 1 if relief shadows.
  pupil: vec4<f32>,
  // The remap tables (`irisRemapTables`), pupil to root, a segment per vec4 so a lookup is one
  // read: front height at its two ends, then the tissue's rest radius there.
  irisSegments: array<vec4<f32>, 15>,
  // The environment's turn about +y (cos, sin), its exposure, 1 if it lights the eye (else windows).
  envLight: vec4<f32>,
  envIrradiance: array<vec4<f32>, 9>, // SH irradiance terms, rgb, exposed (`environmentIrradianceTerms`)
  clipPlane: vec4<f32>, // the cut: unit normal xyz, offset w; all zero for none (clip.wesl)
  // The cut's rounded lip and ghost widths (`EYE_CUT_EDGES`; zero: crisp), 1 if its clear sections
  // refract (`refracting`), 1 while the muscles draw and their occlusion shades the globe.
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
