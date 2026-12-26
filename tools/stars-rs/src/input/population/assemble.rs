//! `build_population`: the set formula over the parsed catalogs, then the distance cap.
//! Subtraction sets derive from Hipparcos + the cross-match, not from Gaia, so they apply inline in
//! the one pass over Gaia rows. Population order is fixed (Gaia mains in page order, GCNS-only
//! supplements, then Hipparcos bright rows): every later stable sort breaks ties by it, so it is in
//! the shipped chunk hashes. GCNS `dist_50` is kiloparsecs; the ×1000 happens once at the parse
//! boundary (`GcnsRow::dist_pc`).

use super::dedup::{famous_gaia_subtraction, positional_gap_subtraction};
use super::grid::count_clamps;
use super::{absolute_magnitude, ra_dec_dist_to_cartesian, DropCounts, Population, Star, StarIds};
use crate::input::dust::{
    EXTINCTION_BUILD_RV, GAIA_BP_RP_PER_AV, GAIA_G_PER_AV, HIPPARCOS_HP_PER_AV,
};
use crate::input::parse::{GaiaMainRow, GcnsRow, Hip2Row};
use crate::input::taper::keep_star;
use rayon::prelude::*;
use rustc_hash::{FxHashMap, FxHashSet};

/// One Gaia chunk's stars, ids and counters (no Bailer-Jones, no photometry, hip, famous, gap).
type GaiaChunk = (Vec<Star>, Vec<StarIds>, u64, u64, u64, u64, u64);

/// Hipparcos-2 bright-star cut: Gaia saturates on stars brighter than this.
pub const HP_BRIGHT_CUT: f64 = 4.0;

/// Maximum heliocentric distance a star may sit at and still join the built
/// population; farther stars are dropped before the grid is derived. Measured: the
/// population is sharply peaked at the Sun
/// (p99.9 ≈ 11 kpc) but LMC/SMC members + bad-parallax junk stretch the bounding
/// box to ~98 kpc, bloating every fixed-`2^bits` leaf cell 4–8×. Positions are
/// heliocentric parsecs, so a star's distance is `|position|`.
pub const MAX_STAR_DISTANCE_PC: f64 = 12_000.0;

// The HIP→Gaia crossmatch misses a few bright Hipparcos stars, so their Gaia twin would survive
// next to the bright patch's copy. This fallback pairs each unmatched one to the nearest bright
// Gaia source in position + magnitude.
//
/// Angular radius (degrees) inside which a Gaia source counts as the same star.
/// Bright Hipparcos and Gaia positions are both J2000-framed but ~25 yr apart in
/// epoch, so a high-proper-motion bright star can drift arcseconds between them;
/// ~40 arcsec is a safe non-false-matching radius given how sparse bright stars
/// are on the sky (nearest-neighbour separations are degrees, not arcseconds);
/// 30 arcsec missed η Cas, whose 1.2″/yr proper motion drifts it to 30.1″.
pub const GAP_MATCH_RADIUS_DEG: f64 = 0.011_111; // 40 arcsec
/// Upper bound on |Hp − G| for the pair to be considered the same star. Hp and
/// Gaia G are different passbands, so even a true match differs by tenths of a
/// magnitude; 1.2 admits that spread (red giants such as η Sgr reach 1.03)
/// without pairing a genuinely different star.
pub const GAP_MATCH_MAG_WINDOW: f64 = 1.2;
/// A matched bright Hipparcos star whose crossmatched Gaia source is fainter than
/// Hp by more than this is treated as crossmatched to a neighbour (β Lep), so its
/// real Gaia twin still needs the positional test. Beyond the passband spread.
pub const SUSPECT_XMATCH_MAG_GAP: f64 = 1.5;
/// Gaia brightness prefilter: only sources at least this bright can twin a
/// bright Hipparcos star (Hp < 4 plus the magnitude window plus margin), so the
/// brute-force nearest search runs over a few thousand rows, not two billion.
pub const GAP_MATCH_MAX_GAIA_MAG: f64 = 6.0;

/// The parsed catalogs and dedup keys `build_population` merges; `tau_v` stays a separate argument.
#[derive(Clone, Copy)]
pub struct PopulationInputs<'a> {
    pub gaia: &'a [GaiaMainRow],
    pub gcns: &'a [GcnsRow],
    pub hip_rows: &'a [Hip2Row],
    pub hip_skipped: u64,
    pub hip_to_source_id: &'a FxHashMap<u32, u64>,
    pub famous_gaia: &'a FxHashSet<u64>,
    pub famous_hip: &'a FxHashSet<u32>,
}

/// Evaluate the set formula over the parsed inputs:
///
///   stars = ((gaiaPlaced ∪ gcnsOnly) ∖ hipMatched ∖ famous) ∪ (hipBright ∖ famous)
///
/// with these counter semantics: per Gaia row, the hipMatched subtraction is
/// tested before the famous one; a bright Hipparcos row is famous only via
/// its cross-matched Gaia id.
///
/// `tau_v` is the Sun-side dust column (A_V, mag) to an equatorial position in pc. Every Gaia,
/// GCNS and Hipparcos star sheds it before its absolute magnitude, so the runtime
/// extinction is the only dimming it sees. `app_mag` stays observed: it ranks the
/// stratification and matches constellation vertices against catalog magnitudes.
pub fn build_population(
    inputs: PopulationInputs,
    tau_v: &(impl Fn([f64; 3]) -> f64 + Sync),
) -> Population {
    let PopulationInputs {
        gaia,
        gcns,
        hip_rows,
        hip_skipped,
        hip_to_source_id,
        famous_gaia,
        famous_hip,
    } = inputs;
    // Gaia ids to subtract as famous — the curated Gaia set plus the Gaia twins
    // of the famous HIP stars (see `famous_gaia_subtraction`). Computed once and
    // tested by both the Gaia and GCNS loops.
    let famous_union = famous_gaia_subtraction(famous_gaia, famous_hip, hip_to_source_id);

    // Inverse of the HIP→source_id crossmatch, so a Gaia-placed star can carry
    // its reverse HIP in the `ids` sidecar. The crossmatch is HIP-keyed and can
    // in rare cases send two HIPs to one source_id; the inverse then keeps an
    // arbitrary winner (last insertion wins), which is acceptable because this
    // reverse id is a display/identity hint, not a dedup key — the dedup keys
    // all flow the forward HIP→source_id direction.
    let source_id_to_hip: FxHashMap<u64, u32> = hip_to_source_id
        .iter()
        .map(|(&hip, &sid)| (sid, hip))
        .collect();

    // hipMatched: Gaia ids that a PRESENT bright Hipparcos row resolves to.
    let hip_bright: Vec<&Hip2Row> = hip_rows
        .iter()
        .filter(|r| r.hp_mag < HP_BRIGHT_CUT)
        .collect();
    let hip_matched: FxHashSet<u64> = hip_bright
        .iter()
        .filter_map(|r| hip_to_source_id.get(&r.hip).copied())
        .collect();

    // Crossmatch-gap fallback: bright Hipparcos stars the crossmatch never maps,
    // or maps to a much fainter neighbour or a missing row, leave their Gaia twin uncontested by hipMatched. Pair each such unmatched
    // bright star to its nearest bright Gaia source in position + magnitude, and
    // subtract that Gaia id positionally. The Gaia prefilter keeps the
    // brute-force nearest search cheap (a few thousand bright rows).
    let mut matched_g_mag: FxHashMap<u64, f64> = FxHashMap::default();
    let mut bright_gaia: Vec<&GaiaMainRow> = Vec::new();
    for r in gaia {
        if hip_matched.contains(&r.source_id) {
            matched_g_mag.insert(r.source_id, r.g_mag);
        }
        if r.g_mag <= GAP_MATCH_MAX_GAIA_MAG {
            bright_gaia.push(r);
        }
    }
    let unmatched_bright_hip: Vec<&Hip2Row> = hip_bright
        .iter()
        .copied()
        .filter(|r| match hip_to_source_id.get(&r.hip) {
            None => true,
            Some(sid) => matched_g_mag
                .get(sid)
                .is_none_or(|g| g - r.hp_mag > SUSPECT_XMATCH_MAG_GAP),
        })
        .collect();
    let gap_subtracted = positional_gap_subtraction(
        &unmatched_bright_hip,
        &bright_gaia,
        GAP_MATCH_RADIUS_DEG,
        GAP_MATCH_MAG_WINDOW,
    );

    let gcns_dist: FxHashMap<u64, f64> = gcns.iter().map(|r| (r.source_id, r.dist_pc)).collect();

    // Every Gaia main id — including rows later dropped for lacking a
    // distance — so a Gaia main later dropped is still not GCNS-only.
    let mut main_source_ids: FxHashSet<u64> =
        FxHashSet::with_capacity_and_hasher(gaia.len() * 2, Default::default());
    for row in gaia {
        main_source_ids.insert(row.source_id);
    }

    let mut drops = DropCounts {
        hip_non_positive_plx: hip_skipped,
        ..Default::default()
    };
    let mut stars: Vec<Star> = Vec::with_capacity(gaia.len() + gcns.len() + hip_bright.len());
    // Parallel to `stars`: every push into one pushes into the other in the
    // same iteration, and the distance cap below drops from both in lockstep.
    let mut ids: Vec<StarIds> = Vec::with_capacity(stars.capacity());

    // ── Gaia mains, in page order ─────────────────────────────────────────
    // The distance resolve + placement is pure per-row, so it parallelises;
    // the subtraction bookkeeping is three integer counters (order-free
    // sums). Chunked map + ordered flatten keeps the output order identical
    // to a sequential loop.
    let chunks: Vec<GaiaChunk> = gaia
        .par_chunks(1 << 16)
        .map(|chunk| {
            let mut out = Vec::with_capacity(chunk.len());
            let mut out_ids = Vec::with_capacity(chunk.len());
            let (mut no_bj, mut no_phot, mut hip_sub, mut famous_sub, mut gap_sub) =
                (0u64, 0u64, 0u64, 0u64, 0u64);
            for row in chunk {
                let dist_pc = row
                    .r_med_photogeo
                    .or(row.r_med_geo)
                    .or_else(|| gcns_dist.get(&row.source_id).copied());
                let Some(dist_pc) = dist_pc else {
                    no_bj += 1;
                    continue;
                };
                // A missing G magnitude (empty CSV cell) parses to NaN at the
                // parse boundary and flows through uncaught — that is
                // deliberate there (see parse.rs). Left uncaught here,
                // `absolute_magnitude(NaN, d)` is NaN, and the abs-mag
                // quantizer's documented NaN semantics map NaN to LUT index 0,
                // the BRIGHTEST bin, un-counted as a clamp: a fake beacon star
                // near Earth. Drop before it can enter the population.
                if !row.g_mag.is_finite() {
                    no_phot += 1;
                    continue;
                }
                // Set formula, hipMatched strictly before famous (a row that
                // is both counts as hipGaiaSubtracted, so the counters stay stable); the
                // positional-gap set is tested last, after the famous union, so
                // a row that is both famous and a gap twin counts famous.
                if hip_matched.contains(&row.source_id) {
                    hip_sub += 1;
                    continue;
                }
                if famous_union.contains(&row.source_id) {
                    famous_sub += 1;
                    continue;
                }
                if gap_subtracted.contains(&row.source_id) {
                    gap_sub += 1;
                    continue;
                }
                let position = ra_dec_dist_to_cartesian(row.ra_deg, row.dec_deg, dist_pc);
                let tau = tau_v(position);
                out.push(Star {
                    position,
                    abs_mag: absolute_magnitude(row.g_mag - tau * GAIA_G_PER_AV, dist_pc),
                    bp_rp: row.bp_rp - tau * GAIA_BP_RP_PER_AV,
                    app_mag: row.g_mag,
                    is_supplement: false,
                });
                out_ids.push(StarIds {
                    gaia: Some(row.source_id),
                    hip: source_id_to_hip.get(&row.source_id).copied(),
                });
            }
            (out, out_ids, no_bj, no_phot, hip_sub, famous_sub, gap_sub)
        })
        .collect();
    // Ordered flatten in page order — the `ids` extend rides the same loop as
    // the `stars` extend, so the two vecs stay byte-order-parallel regardless
    // of how the chunks were scheduled across threads.
    for (chunk, chunk_ids, no_bj, no_phot, hip_sub, famous_sub, gap_sub) in chunks {
        stars.extend(chunk);
        ids.extend(chunk_ids);
        drops.no_bailer_jones += no_bj;
        drops.no_photometry += no_phot;
        drops.hip_gaia_subtracted += hip_sub;
        drops.famous_subtracted += famous_sub;
        drops.positional_gap_subtracted += gap_sub;
    }

    // ── GCNS-only supplements, in GCNS file order ─────────────────────────
    // The outer-edge taper is applied FIRST — before the hipMatched/famous
    // subtractions, so a taper-dropped row is never counted against any
    // subtraction counter. The decision is a pure hash of `source_id`, so
    // every bake drops the same set. `dist_pc` is the already-parsec GCNS distance,
    // equal to `|position|`.
    for row in gcns {
        if main_source_ids.contains(&row.source_id) {
            continue; // contributed only its distance, joined above
        }
        if !keep_star(row.source_id, row.dist_pc, true) {
            continue; // faint dwarf thinned out of the supplement's outer shell
        }
        // Same missing-photometry guard as the Gaia main loop above — see
        // its comment for why an un-caught NaN G magnitude is a fake-beacon
        // bug, not a harmless clamp.
        if !row.g_mag.is_finite() {
            drops.no_photometry += 1;
            continue;
        }
        if hip_matched.contains(&row.source_id) {
            drops.hip_gaia_subtracted += 1;
            continue;
        }
        if famous_union.contains(&row.source_id) {
            drops.famous_subtracted += 1;
            continue;
        }
        if gap_subtracted.contains(&row.source_id) {
            drops.positional_gap_subtracted += 1;
            continue;
        }
        let position = ra_dec_dist_to_cartesian(row.ra_deg, row.dec_deg, row.dist_pc);
        let tau = tau_v(position);
        stars.push(Star {
            position,
            abs_mag: absolute_magnitude(row.g_mag - tau * GAIA_G_PER_AV, row.dist_pc),
            bp_rp: row.bp_rp - tau * GAIA_BP_RP_PER_AV,
            app_mag: row.g_mag,
            is_supplement: true,
        });
        ids.push(StarIds {
            gaia: Some(row.source_id),
            hip: source_id_to_hip.get(&row.source_id).copied(),
        });
    }

    // ── Hipparcos bright patch (Hp < 4.0) ─────────────────────────────────
    for row in &hip_bright {
        // Famous either way: its crossmatched Gaia id is curated, OR the star
        // itself is a curated famous HIP (the saturated bright stars, which
        // often have no Gaia row at all — only this direct HIP test catches
        // them, since there is no source_id to look up).
        let gaia_famous = hip_to_source_id
            .get(&row.hip)
            .is_some_and(|sid| famous_gaia.contains(sid));
        if gaia_famous || famous_hip.contains(&row.hip) {
            drops.famous_subtracted += 1;
            continue;
        }
        let position = ra_dec_dist_to_cartesian(row.ra_deg, row.dec_deg, row.dist_pc);
        let tau = tau_v(position);
        stars.push(Star {
            position,
            abs_mag: absolute_magnitude(row.hp_mag - tau * HIPPARCOS_HP_PER_AV, row.dist_pc),
            bp_rp: bv_to_bp_rp(row.bv - tau / EXTINCTION_BUILD_RV),
            app_mag: row.hp_mag,
            is_supplement: false,
        });
        // The bright patch is HIP-native; its Gaia twin (if the crossmatch has
        // one) rides along as the reverse identity.
        ids.push(StarIds {
            gaia: hip_to_source_id.get(&row.hip).copied(),
            hip: Some(row.hip),
        });
    }

    // ── Distance cap: drop far outliers before the grid is derived ────────
    // Applied after the population is assembled, before the clamps, grid and
    // octree all read this same `stars` Vec. Capping here keeps
    // the quantization grid tight around the local sample instead of the ~98 kpc
    // box a handful of LMC/SMC + bad-parallax outliers would otherwise force.
    // `retain` preserves population order, which the later stable sorts observe.
    let before_cap = stars.len() as u64;
    let max_dist_sq_pc = MAX_STAR_DISTANCE_PC * MAX_STAR_DISTANCE_PC;
    // `stars` and `ids` are index-parallel, so the cap must drop the same
    // indices from both. Consuming them together through `zip`/`unzip` makes
    // the lockstep structural rather than a pair of retains that could drift.
    let (kept_stars, kept_ids): (Vec<Star>, Vec<StarIds>) = stars
        .into_iter()
        .zip(ids)
        .filter(|(s, _)| {
            let [x, y, z] = s.position;
            x * x + y * y + z * z <= max_dist_sq_pc
        })
        .unzip();
    let stars = kept_stars;
    let ids = kept_ids;
    drops.far_distance = before_cap - stars.len() as u64;

    let clamps = count_clamps(&stars);

    Population {
        stars,
        ids,
        drops,
        clamps,
    }
}

/// Gaia DR3 Table 5.9: G_BP − G_RP = f(B−V), Horner form — port of
/// `tools/utils/color/bvToBpRp.ts`.
#[inline]
pub(super) fn bv_to_bp_rp(bv: f64) -> f64 {
    0.06483 + bv * (1.575 + bv * (-0.7815 + bv * (0.5707 + bv * -0.176)))
}
