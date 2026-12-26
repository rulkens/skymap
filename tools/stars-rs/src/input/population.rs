//! Population assembly: the deduped star list and its id sidecar (`assemble`), the dedup sets
//! (`dedup`), the quantisation grid (`grid`), then the clamp counts and LUT snap that feed the octree
//! bake (`snap`).

pub mod assemble;
mod dedup;
pub mod grid;
pub mod snap;

#[derive(Default, Clone, Copy, Debug, PartialEq, Eq)]
pub struct DropCounts {
    pub no_bailer_jones: u64,
    pub hip_non_positive_plx: u64,
    pub famous_subtracted: u64,
    pub hip_gaia_subtracted: u64,
    /// Gaia rows dropped because they positionally duplicate a bright Hipparcos
    /// star missing from the crossmatch (the gap fallback). Distinct from
    /// `hip_gaia_subtracted`, which counts the crossmatch-resolved duplicates.
    pub positional_gap_subtracted: u64,
    pub far_distance: u64,
    pub no_photometry: u64,
}

#[derive(Default, Clone, Copy, Debug, PartialEq, Eq)]
pub struct ClampCounts {
    pub abs_mag: u64,
    pub color_idx: u64,
}

/// One deduped population star, pre-quantization.
pub struct Star {
    pub position: [f64; 3],
    pub abs_mag: f64,
    pub bp_rp: f64,
    pub app_mag: f64,
    pub is_supplement: bool,
}

/// Source identifiers for one population star, parallel to `Population.stars`
/// (`ids[i]` identifies `stars[i]`). This is the identity joint the
/// constellation endpoint-resolver (a later PR) reads to map a rendered
/// polyline vertex back to the exact star it drew: a Gaia-catalogued vertex
/// carries a `gaia` source_id, a saturated bright vertex carries only its
/// `hip`, and a crossmatched star carries both. Populated inline as each star
/// is placed so it never has to be reconstructed from position later.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct StarIds {
    pub gaia: Option<u64>,
    pub hip: Option<u32>,
}

/// M = m − 5·log10(d_pc) + 5.
#[inline]
fn absolute_magnitude(apparent: f64, dist_pc: f64) -> f64 {
    apparent - 5.0 * dist_pc.log10() + 5.0
}

/// RA/Dec/dist → heliocentric cartesian (equatorial J2000 frame), port of
/// `raDecDistToCartesian`. libm sin/cos here vs V8's fdlibm port may differ
/// by ulps — that is the one accepted source of rare quantization-bin flips
/// the equivalence report tolerates.
#[inline]
pub(crate) fn ra_dec_dist_to_cartesian(ra_deg: f64, dec_deg: f64, dist: f64) -> [f64; 3] {
    let ra = ra_deg * std::f64::consts::PI / 180.0;
    let dec = dec_deg * std::f64::consts::PI / 180.0;
    let cos_dec = dec.cos();
    [
        dist * cos_dec * ra.cos(),
        dist * cos_dec * ra.sin(),
        dist * dec.sin(),
    ]
}

pub struct Population {
    pub stars: Vec<Star>,
    // ids[i] identifies stars[i]. The constellation endpoint-resolver
    // (`constellations/resolve.rs`) uses it to look up a vertex's star by HIP id
    // (`resolve_hip`) and to filter the bright subset it scans
    // (`bright_population`, in `artifact.rs`).
    pub ids: Vec<StarIds>,
    pub drops: DropCounts,
    pub clamps: ClampCounts,
}

#[cfg(test)]
mod tests;
