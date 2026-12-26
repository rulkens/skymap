//! The crossmatch dedup sets: famous Gaia ids (curated plus the HIP twins) and the positional gap fallback.

use super::ra_dec_dist_to_cartesian;
use crate::input::parse::{GaiaMainRow, Hip2Row};
use rustc_hash::{FxHashMap, FxHashSet};

/// Gaia source_ids to subtract as famous: the curated Gaia ids unioned with the Gaia ids the famous
/// HIP stars resolve to through the crossmatch. The brightest famous stars saturate Gaia DR3, so
/// they carry a `hip` but no `gaiaDr3`; keying on Gaia id alone would let their Gaia twin survive as
/// a duplicate body. A famous HIP with no crossmatch entry contributes nothing here: the bright
/// Hipparcos loop subtracts it directly by HIP.
pub(super) fn famous_gaia_subtraction(
    famous_gaia: &FxHashSet<u64>,
    famous_hip: &FxHashSet<u32>,
    hip_to_source_id: &FxHashMap<u32, u64>,
) -> FxHashSet<u64> {
    let mut union = famous_gaia.clone();
    for hip in famous_hip {
        if let Some(&sid) = hip_to_source_id.get(hip) {
            union.insert(sid);
        }
    }
    union
}

/// Gaia source_ids to subtract because they duplicate a bright Hipparcos star missing from the
/// crossmatch: for each such star, the nearest bright Gaia source within `radius_deg` whose
/// magnitude is within `mag_window` of Hp is its twin, dropped so the HIP copy stands alone.
///
/// Distance is the great-circle dot product of unit vectors in the `ra_dec_dist_to_cartesian`
/// frame, correct at the poles and across the RA=0/360 wrap where a (Δra, Δdec) Euclidean distance
/// is not; a larger dot is a smaller angle, so the radius test is `dot ≥ cos(radius)`. `bright_gaia`
/// is pre-filtered, so a brute-force nearest needs no spatial index.
pub(super) fn positional_gap_subtraction(
    unmatched_bright_hip: &[&Hip2Row],
    bright_gaia: &[&GaiaMainRow],
    radius_deg: f64,
    mag_window: f64,
) -> FxHashSet<u64> {
    let cos_radius = (radius_deg * std::f64::consts::PI / 180.0).cos();
    let mut out = FxHashSet::default();
    for hip in unmatched_bright_hip {
        let hv = ra_dec_dist_to_cartesian(hip.ra_deg, hip.dec_deg, 1.0);
        // Track the largest dot (smallest angle) among in-window candidates.
        let mut best: Option<(f64, u64)> = None;
        for g in bright_gaia {
            if (hip.hp_mag - g.g_mag).abs() > mag_window {
                continue;
            }
            let gv = ra_dec_dist_to_cartesian(g.ra_deg, g.dec_deg, 1.0);
            let dot = hv[0] * gv[0] + hv[1] * gv[1] + hv[2] * gv[2];
            if dot < cos_radius {
                continue; // outside the angular radius
            }
            if best.is_none_or(|(best_dot, _)| dot > best_dot) {
                best = Some((dot, g.source_id));
            }
        }
        if let Some((_, sid)) = best {
            out.insert(sid);
        }
    }
    out
}
