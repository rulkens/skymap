//! The star colour and magnitude LUTs and the Morton grid — a port of
//! `src/data/starCatalog/starPhotometryLut.ts`. The app decodes the baked columns against these
//! constants, so they are copied, not chosen; `tests/fixtures/star-octree` proves them.
//!
//! The quantizers replicate JS's NaN flow-through: `Math.floor(NaN)` is NaN, both range comparisons
//! are false and `NaN & 0x7f` is 0, so NaN quantizes to index 0. Rust's `f64 as i64` of NaN is 0
//! too, and the comparisons mirror the TS ones.

pub const STAR_ABSMAG_LEVELS: i64 = 128;
pub const STAR_ABSMAG_STEP: f64 = 0.19;
pub const STAR_ABSMAG_MIN: f64 = -6.0;
pub const STAR_COLORIDX_LEVELS: i64 = 64;
pub const STAR_COLORIDX_MIN: f64 = -0.6;
pub const STAR_COLORIDX_MAX: f64 = 4.4;
pub const STAR_COLORIDX_STEP: f64 =
    (STAR_COLORIDX_MAX - STAR_COLORIDX_MIN) / STAR_COLORIDX_LEVELS as f64;

/// Raw (un-clamped) absMag bin: `floor((absMag − MIN) / STEP)` as f64, so the
/// caller can both count clamps (TS `countClamps`) and quantize, with the
/// exact JS NaN/out-of-range semantics in one place.
#[inline]
pub fn abs_mag_bin(abs_mag: f64) -> f64 {
    ((abs_mag - STAR_ABSMAG_MIN) / STAR_ABSMAG_STEP).floor()
}

#[inline]
pub fn bp_rp_bin(bp_rp: f64) -> f64 {
    ((bp_rp - STAR_COLORIDX_MIN) / STAR_COLORIDX_STEP).floor()
}

/// Clamp a raw bin into `[0, max]`, mirroring TS `clampIndex`: NaN fails both
/// comparisons and falls through to the cast, which yields 0 — same as JS's
/// `NaN & mask`.
#[inline]
fn clamp_index(bin: f64, max: i64) -> u32 {
    if bin < 0.0 {
        0
    } else if bin > max as f64 {
        max as u32
    } else {
        bin as i64 as u32 // NaN → 0, matching `NaN & 0x7f` in the TS packer
    }
}

/// Quantize an absolute magnitude to its 7-bit LUT index (clamped 0..127).
#[inline]
pub fn abs_mag_to_lut_index(abs_mag: f64) -> u32 {
    clamp_index(abs_mag_bin(abs_mag), STAR_ABSMAG_LEVELS - 1)
}

/// Quantize a BP−RP colour to its 6-bit LUT index (clamped 0..63).
#[inline]
pub fn bp_rp_to_color_idx(bp_rp: f64) -> u32 {
    clamp_index(bp_rp_bin(bp_rp), STAR_COLORIDX_LEVELS - 1)
}

/// Dequantize a 7-bit magnitude index to its bin centre. The octree flux merge
/// seeds each leaf's flux from its *record* magnitude (this dequantized value),
/// not the raw one, so an aggregate sums exactly the flux its refined leaves
/// deposit — see `population::snap_abs_mag`.
#[inline]
pub fn lut_index_to_abs_mag(i: u32) -> f64 {
    STAR_ABSMAG_MIN + (i as f64 + 0.5) * STAR_ABSMAG_STEP
}

/// Dequantize a 6-bit colour index to its bin centre in BP−RP (`colorIdxToBpRp`).
#[inline]
pub fn color_idx_to_bp_rp(i: u32) -> f64 {
    STAR_COLORIDX_MIN + (i as f64 + 0.5) * STAR_COLORIDX_STEP
}

/// Everything the header carries besides counts.
#[derive(Clone, Copy, Debug)]
pub struct Grid {
    pub morton_bits_per_axis: u32,
    pub cell_edge_pc: f64, // f64 in memory (quantization math); f32 on disk
    pub origin: [f64; 3],
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn lut_quantization_boundaries() {
        // Exactly on a bin edge floors into the upper bin (floor semantics).
        assert_eq!(abs_mag_to_lut_index(STAR_ABSMAG_MIN), 0);
        assert_eq!(abs_mag_to_lut_index(STAR_ABSMAG_MIN + STAR_ABSMAG_STEP), 1);
        // Just below the floor clamps to 0; above the ceiling clamps to 127.
        assert_eq!(abs_mag_to_lut_index(STAR_ABSMAG_MIN - 1e-9), 0);
        assert_eq!(abs_mag_to_lut_index(100.0), 127);
        // Bin centre dequantizes to itself.
        let centre = lut_index_to_abs_mag(64);
        assert_eq!(abs_mag_to_lut_index(centre), 64);
        // Colour window: −0.6 → 0, 4.4 (the ceiling) clamps to 63.
        assert_eq!(bp_rp_to_color_idx(STAR_COLORIDX_MIN), 0);
        assert_eq!(bp_rp_to_color_idx(STAR_COLORIDX_MAX), 63);
        assert_eq!(bp_rp_to_color_idx(STAR_COLORIDX_MAX - 1e-9), 63);
        // NaN follows the JS path: quantizes to 0, and its raw bin fails both
        // clamp-count comparisons.
        assert_eq!(abs_mag_to_lut_index(f64::NAN), 0);
        let bin = abs_mag_bin(f64::NAN);
        assert!(!(bin < 0.0) && !(bin > (STAR_ABSMAG_LEVELS - 1) as f64));
    }
}
