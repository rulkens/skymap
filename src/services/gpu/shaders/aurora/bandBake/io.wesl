// aurora/bandBake/io.wesl — shared by the draw that lays the curtain lines down as strokes: the
// dye the fine fluid starts from (the rest of the bake is compute, in the files beside this one).

// Mirrored by createBandBaker.ts (16 bytes).
struct Raster {
  // Band cells across the target, whatever its size in texels.
  size: vec2<f32>,
  // Above 0, every stroke is drawn this wide, cells, and as bright as its line is at its
  // narrowest ('narrowCells' wide): where the fine fluid's shear is, not the dye.
  shearCells: f32,
  narrowCells: f32,
}

// A soft round mark: a stroke of the footprint.
struct SplatOut {
  @builtin(position) clip: vec4<f32>,
  // From the mark's centre, cells.
  @location(0) offset: vec2<f32>,
  // x its weight, y its width (the Gaussian's standard deviation, cells).
  @location(1) @interpolate(flat) stroke: vec2<f32>,
}
