// retinalCells/cell/surface.wesl — the measured surface structure of two organelles as a height in µm
// over the file's own µm point (no texture, no UVs: solid noise holds across a cut). Sizes from the
// surface study (packages/eye-bench/README.md cites them); each term fades out by `detailFade`
// before a pixel can alias it, and past that the noise is not evaluated at all.

import package::eye::tissue::detailFade;
import package::eye::tissue::valueNoise3;

// Nucleolus: 0.3 µm bulges ±30 nm, 18 nm granules ±3 nm (Hernández-Verdún 2010).
const BULGE_UM = vec2<f32>(0.3, 0.06);
const GRANULE_UM = vec2<f32>(0.018, 0.006);
// Dense bodies: ~50 nm subunits ±5 nm, a 22 nm octave ±2 nm (Haralampus-Grynaviski 2003).
const LUMP_UM = vec2<f32>(0.05, 0.010);
const SUBLUMP_UM = vec2<f32>(0.022, 0.004);
// Each octave's lattice offset, so two octaves never share a cell corner.
const OCTAVE_SHIFT: f32 = 7.0;

// Two octaves of value noise, each `(cell µm, peak-to-peak µm)`, each faded on its own cell.
fn lumpHeightUm(point: vec3<f32>, footprintUm: f32, coarse: vec2<f32>, fine: vec2<f32>) -> f32 {
  var height = 0.0;
  let coarseFade = detailFade(coarse.x, footprintUm);
  if (coarseFade > 0.0) {
    height += coarseFade * coarse.y * (valueNoise3(point / coarse.x) - 0.5);
  }
  let fineFade = detailFade(fine.x, footprintUm);
  if (fineFade > 0.0) {
    height += fineFade * fine.y * (valueNoise3(point / fine.x + OCTAVE_SHIFT) - 0.5);
  }
  return height;
}

// The pattern `surface` names (1 nucleolus, 2 dense-body lumps; createCellRenderer's
// CELL_SURFACE_CODES), as a height in µm.
fn surfaceHeightUm(surface: u32, point: vec3<f32>, footprintUm: f32) -> f32 {
  switch (surface) {
    case 1u: {
      return lumpHeightUm(point, footprintUm, BULGE_UM, GRANULE_UM);
    }
    case 2u: {
      return lumpHeightUm(point, footprintUm, LUMP_UM, SUBLUMP_UM);
    }
    default: {
      return 0.0;
    }
  }
}
