// aurora/bandBake/io.wesl — shared by the bake's stages: the draw that lays the curtain lines
// down as strokes (the dye the fine fluid starts from), the stage two compute files keep, and
// what the compute files share.

// The compute stages' workgroup sizes; the baker's dispatch counts follow them
// (bandBake.constants.ts).
const WORKGROUP: u32 = 8u;
const LINE_WORKGROUP: u32 = 64u;

// A column on the periodic axis.
fn wrapped(col: i32, width: i32) -> i32 {
  return ((col % width) + width) % width;
}

// Whether an invocation lies past a grid its dispatch was rounded up to cover.
fn outside(cell: vec2<u32>, size: vec2<u32>) -> bool {
  return any(cell >= size);
}

struct Kept {
  // The stage a snapshot is written as, or read back as.
  stage: u32,
}

struct Raster {
  // Band cells across the target, whatever its size in texels.
  size: vec2<f32>,
  // Above 0, every stroke is drawn this wide, cells, and as bright as its line is at its
  // narrowest ('narrowCells' wide): where the fine fluid's shear is, not the dye.
  shearCells: f32,
  narrowCells: f32,
}

// A soft round mark: one stroke of a curtain line.
struct SplatOut {
  @builtin(position) clip: vec4<f32>,
  // From the mark's centre, cells.
  @location(0) offset: vec2<f32>,
  // x its weight, y its width (the Gaussian's standard deviation, cells).
  @location(1) @interpolate(flat) stroke: vec2<f32>,
}
