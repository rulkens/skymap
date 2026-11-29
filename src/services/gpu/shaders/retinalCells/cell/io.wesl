// retinalCells/cell/io.wesl — where a baked cell sits: its mesh is in its own micrometres, and this
// group takes it to clip space and into the frame it is lit in (eye/io.wesl's EyeUniforms, the eye's
// mm, or the cell scene's own µm with the maps the identity). `CellPlacement` (176 bytes) is a
// byte-layout contract with `writeCellPlacement` (parity test).

struct CellPlacement {
  // Folded on the CPU in f64, camera-relative, so no f32 here adds the eye's 23 mm to a micrometre.
  clipFromCell: mat4x4<f32>,
  eyeFromCell: mat4x4<f32>, // for the light and the cut only: ~2 nm of f32 at 23 mm
  normalFromCell: mat3x3<f32>, // its rotation, unit
};

@group(1) @binding(0) var<uniform> placement: CellPlacement;

// The draw's part colour, linear rgb (w unused): one 16-byte slot per palette colour at a dynamic
// offset (createCellRenderer), rewritten only when a swatch changes it.
@group(2) @binding(0) var<uniform> partColour: vec4<f32>;

// The eye's varyings plus the point in the file's own µm (the surface patterns: eye mm holds only
// ~2 nm at 23 mm, a ninth of a nucleolar granule) and the part colour with its vertex tone (tone.wesl).
struct CellVertexOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) positionMm: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) positionCell: vec3<f32>,
  @location(3) albedo: vec3<f32>,
};
