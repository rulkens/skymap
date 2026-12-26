//! The octree bake input: population rows snapped to the LUT bins, and the clamp counts over them.

use super::{ClampCounts, Star};
use crate::format::{
    abs_mag_bin, abs_mag_to_lut_index, bp_rp_bin, bp_rp_to_color_idx, color_idx_to_bp_rp,
    lut_index_to_abs_mag, Grid, STAR_ABSMAG_LEVELS, STAR_COLORIDX_LEVELS,
};
use rayon::prelude::*;

/// Counted clamps over the whole deduped population: stars whose bin falls outside the LUT.
pub(super) fn count_clamps(stars: &[Star]) -> ClampCounts {
    stars
        .par_iter()
        .map(|s| {
            let mut c = ClampCounts::default();
            let ia = abs_mag_bin(s.abs_mag);
            if ia < 0.0 || ia > (STAR_ABSMAG_LEVELS - 1) as f64 {
                c.abs_mag = 1;
            }
            let ic = bp_rp_bin(s.bp_rp);
            if ic < 0.0 || ic > (STAR_COLORIDX_LEVELS - 1) as f64 {
                c.color_idx = 1;
            }
            c
        })
        .reduce(ClampCounts::default, |a, b| ClampCounts {
            abs_mag: a.abs_mag + b.abs_mag,
            color_idx: a.color_idx + b.color_idx,
        })
}

/// The octree bake's input: 3·n positions relative to the grid origin, absMag and colour per star.
/// `snap_population` snaps the two columns to their LUT bins; the seeded test input leaves them raw.
pub struct OctreeInput {
    pub positions: Vec<f64>,
    pub abs_mag: Vec<f32>,
    pub colour: Vec<f32>,
}

/// A magnitude snapped to its LUT bin centre, as the f32 the bake columns hold:
/// a blob's flux must sum what its records will draw, and a star past the LUT floor draws there.
pub(crate) fn snap_abs_mag(abs_mag: f64) -> f32 {
    lut_index_to_abs_mag(abs_mag_to_lut_index(abs_mag)) as f32
}

pub(crate) fn snap_colour(bp_rp: f64) -> f32 {
    color_idx_to_bp_rp(bp_rp_to_color_idx(bp_rp)) as f32
}

pub fn snap_population(stars: &[Star], grid: &Grid) -> OctreeInput {
    // A NaN would reach every ancestor blob; it is a parse bug, so stop.
    for (i, s) in stars.iter().enumerate() {
        assert!(
            s.abs_mag.is_finite() && s.bp_rp.is_finite(),
            "star {i}: non-finite absMag {} or colour {}",
            s.abs_mag,
            s.bp_rp
        );
    }
    OctreeInput {
        positions: stars
            .iter()
            .flat_map(|s| (0..3).map(move |a| s.position[a] - grid.origin[a]))
            .collect(),
        abs_mag: stars.iter().map(|s| snap_abs_mag(s.abs_mag)).collect(),
        colour: stars.iter().map(|s| snap_colour(s.bp_rp)).collect(),
    }
}
