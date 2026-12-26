//! taper: thins the GCNS supplement's outer edge so the local star map fades into the
//! survey background instead of ending at a hard shell at 100 pc (the uncorrected
//! flux density steps down 2.2x there, which draws as a bright ball around the Sun).
//! Everything inside 70 pc is kept, then the keep probability falls linearly to zero
//! at 100 pc. Main-catalog stars are never touched.
//!
//! The coin is a pure hash of the Gaia `source_id` (`splitmix64`, top 53 bits as a
//! float in [0,1)), not a stateful PRNG, so a rebuild drops the same stars in any
//! iteration order. Those stars are in the shipped chunk hashes.

/// Inside this heliocentric radius (parsecs) every supplement star is kept.
pub const SUPPLEMENT_TAPER_START_PC: f64 = 70.0;

/// At and beyond this heliocentric radius (parsecs) every supplement star is dropped.
pub const SUPPLEMENT_TAPER_END_PC: f64 = 100.0;

/// Reference splitmix64 (Steele, Lea & Flood, 2014). Known answer:
/// `splitmix64(0) = 0xE220A8397B1DCDAF`.
fn splitmix64(x: u64) -> u64 {
    let mut z = x.wrapping_add(0x9E3779B97F4A7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58476D1CE4E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D049BB133111EB);
    z ^ (z >> 31)
}

/// Map `source_id` to a uniform in [0,1) via splitmix64, taking the top 53 bits
/// (`>> 11`) so the value lands exactly on an f64 mantissa.
fn hash01(source_id: u64) -> f64 {
    (splitmix64(source_id) >> 11) as f64 / (1u64 << 53) as f64
}

/// Inclusion probability p(d) for a supplement star at heliocentric distance
/// `dist_pc`: 1 inside the taper start, 0 at/after the taper end, linear between.
fn inclusion_probability(dist_pc: f64) -> f64 {
    if dist_pc <= SUPPLEMENT_TAPER_START_PC {
        1.0
    } else if dist_pc >= SUPPLEMENT_TAPER_END_PC {
        0.0
    } else {
        (SUPPLEMENT_TAPER_END_PC - dist_pc) / (SUPPLEMENT_TAPER_END_PC - SUPPLEMENT_TAPER_START_PC)
    }
}

/// Keep decision for a candidate population star. Main-catalog rows are always
/// kept — the taper only thins the GCNS supplement's outer shell. A supplement
/// star is kept iff its identity hash falls under the distance-dependent
/// inclusion probability (see the module header on determinism).
pub fn keep_star(source_id: u64, dist_pc: f64, is_supplement: bool) -> bool {
    if !is_supplement {
        return true;
    }
    hash01(source_id) < inclusion_probability(dist_pc)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splitmix64_known_answer() {
        // The canonical reference vector — if the constants or schedule drift,
        // this changes.
        assert_eq!(splitmix64(0), 0xE220A8397B1DCDAF);
    }

    #[test]
    fn keeps_inside_taper_start_drops_beyond_end() {
        assert!(keep_star(12345, 60.0, true));
        assert!(keep_star(999_999_999_999, 60.0, true));
        assert!(!keep_star(12345, 100.0, true));
        assert!(!keep_star(999_999_999_999, 110.0, true));
    }

    #[test]
    fn decides_85pc_star_by_identity_hash() {
        // p = 0.5 at 85 pc. Real Gaia DR3 ids whose hash01 was computed from
        // this implementation: Barnard's Star (≈0.4735 < 0.5 → kept), Ross 154
        // (≈0.9589 ≥ 0.5 → dropped). Flips if the hash schedule drifts.
        assert!(keep_star(4472832130942575872, 85.0, true));
        assert!(!keep_star(4075141768785646848, 85.0, true));
    }

    #[test]
    fn never_taper_drops_a_main_star() {
        // Ross 154's hash would drop it as a supplement at 85 pc; as a main row
        // it is kept unconditionally, at any distance.
        assert!(keep_star(4075141768785646848, 85.0, false));
        assert!(keep_star(4075141768785646848, 99.0, false));
    }
}
