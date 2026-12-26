//! Population assembly — the fused port of `buildStars.ts`'s resolve/place
//! stage plus `selectStars.ts`'s set formula, `countClamps`, `deriveGrid`,
//! and `quantizeStar`.
//!
//! ── Why the TS stages are fused here ───────────────────────────────────────
//!
//! The TS build materialises `GaiaSelectedRow[]`, hands it to `selectStars`,
//! then re-associates truncation tags across the dedup via position-array
//! identity. That reference-join exists because two owners (set algebra vs
//! build bookkeeping) share rows across a function boundary. In Rust the
//! subtraction sets (`hipMatched`, `famousGaiaIds`) are both known *before*
//! any Gaia row is processed — they derive from Hipparcos + the cross-match,
//! not from Gaia — so the set formula can be applied inline during the single
//! pass that resolves distances and places stars. Same formula, same counter
//! semantics (the hipMatched test strictly before the famous test, per row),
//! one pass instead of three materialisations. Population order is preserved
//! exactly: Gaia mains in page order, then GCNS-only supplements in GCNS file
//! order, then Hipparcos bright rows — the order every later stable sort's
//! tie-breaking observes.
//!
//! ── GCNS distances arrive already in parsecs ──────────────────────────────
//!
//! The GCNS CSV's `dist_50` column is KILOparsecs; the ×1000 conversion to
//! parsecs happens exactly once at the parse boundary (see the
//! `GcnsRow::dist_pc` docstring in `parse.rs`), so this module — like every
//! consumer of a catalog parser in the repo — speaks parsecs uniformly. The
//! original TS build consumed dist_50 verbatim as pc, cramming the ~217k
//! GCNS-only supplements 1000× too near (visible as the absMag clamp count ≈
//! the supplement population); the TS side carries the same fix.

use crate::format::{
    abs_mag_bin, abs_mag_to_lut_index, bp_rp_bin, bp_rp_to_color_idx, color_idx_to_bp_rp, lut_index_to_abs_mag,
    pack_star_record, Grid, STAR_ABSMAG_LEVELS, STAR_COLORIDX_LEVELS,
};
use crate::dust::{EXTINCTION_BUILD_RV, GAIA_BP_RP_PER_AV, GAIA_G_PER_AV, HIPPARCOS_HP_PER_AV};
use crate::morton::morton_encode3;
use crate::parse::{GaiaMainRow, GcnsRow, Hip2Row};
use crate::taper::keep_star;
use rayon::prelude::*;
use rustc_hash::{FxHashMap, FxHashSet};

/// Hipparcos-2 bright-star cut: Gaia saturates on stars brighter than this.
pub const HP_BRIGHT_CUT: f64 = 4.0;

// ── Crossmatch-gap positional fallback tuning ─────────────────────────────
// The forward HIP→Gaia crossmatch resolves most bright Hipparcos stars, but a
// handful are simply absent from it. Their Gaia twin then survives the
// hipMatched subtraction uncontested, doubling the star the bright patch also
// emits. This fallback catches that last class by matching an unmatched bright
// Hipparcos star to the nearest bright Gaia source in position + magnitude.
//
/// Angular radius (degrees) inside which a Gaia source counts as the same star.
/// Bright Hipparcos and Gaia positions are both J2000-framed but ~25 yr apart in
/// epoch, so a high-proper-motion bright star can drift arcseconds between them;
/// ~30 arcsec is a safe non-false-matching radius given how sparse bright stars
/// are on the sky (nearest-neighbour separations are degrees, not arcseconds).
pub const GAP_MATCH_RADIUS_DEG: f64 = 0.008_333; // 30 arcsec
/// Upper bound on |Hp − G| for the pair to be considered the same star. Hp and
/// Gaia G are different passbands, so even a true match differs by tenths of a
/// magnitude; 1.0 admits that spread without pairing a genuinely different star.
pub const GAP_MATCH_MAG_WINDOW: f64 = 1.0;
/// Gaia brightness prefilter: only sources at least this bright can twin a
/// bright Hipparcos star (Hp < 4 plus the magnitude window plus margin), so the
/// brute-force nearest search runs over a few thousand rows, not two billion.
pub const GAP_MATCH_MAX_GAIA_MAG: f64 = 6.0;

/// Maximum heliocentric distance a star may sit at and still join the built
/// population; farther stars are dropped before the grid is derived. Mirror of
/// the TS `MAX_STAR_DISTANCE_PC` (buildStars.ts) — see that constant's docstring
/// for the measured evidence: the population is sharply peaked at the Sun
/// (p99.9 ≈ 11 kpc) but LMC/SMC members + bad-parallax junk stretch the bounding
/// box to ~98 kpc, bloating every fixed-`2^bits` leaf cell 4–8×. Positions are
/// heliocentric parsecs, so a star's distance is `|position|`.
pub const MAX_STAR_DISTANCE_PC: f64 = 12_000.0;

/// Octree grid resolution — 10 bits/axis = 1024³ leaf cells. Fits the locked
/// SKST format with no version bump: a node's mortonIndex is a u32 and 3×10 = 30
/// bits stay inside it; the runtime reads mortonBitsPerAxis + cellEdgePc from the
/// header rather than assuming a resolution.
pub const DEFAULT_MORTON_BITS: u32 = 10;

/// Gates the two dedup rules TS lacks (famous-by-HIP, positional gap). Off, the selection equals
/// `selectStars.ts`, so the first Rust bake can prove itself byte-identical to the TS one.
const EXTRA_DEDUP: bool = false;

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

/// One deduped population star, pre-quantization (TS `StarInput` + its tag).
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
    [dist * cos_dec * ra.cos(), dist * cos_dec * ra.sin(), dist * dec.sin()]
}

pub struct Population {
    pub stars: Vec<Star>,
    // ids[i] identifies stars[i]. The constellation endpoint-resolver
    // (`constellations.rs`) uses it to look up a vertex's star by HIP id
    // (`resolve_hip`) and to filter the bright subset it scans
    // (`bright_population`).
    pub ids: Vec<StarIds>,
    pub drops: DropCounts,
    pub clamps: ClampCounts,
}

/// Gaia source_ids to subtract as famous: the curated Gaia ids unioned with the
/// Gaia ids that the famous HIP stars resolve to through the crossmatch. The
/// seed carries two dedup keys because the brightest famous stars saturate Gaia
/// DR3 — those have a `hip` but no `gaiaDr3`, so keying on Gaia id alone would
/// let their Gaia twin (present at fainter, non-saturated flux, or from a
/// neighbouring window) survive as a duplicate scene body. Resolving each famous
/// HIP forward through the crossmatch recovers the Gaia id to subtract. A famous
/// HIP with no crossmatch entry (Gaia has no row at all) contributes nothing
/// here — the bright Hipparcos loop subtracts it directly by HIP instead.
fn famous_gaia_subtraction(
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

/// Gaia source_ids to additionally subtract because they duplicate a bright
/// Hipparcos star that is missing from the crossmatch. For each unmatched bright
/// Hipparcos star, the nearest bright Gaia source within `radius_deg` whose
/// magnitude is within `mag_window` of Hp is that star's Gaia twin and is
/// dropped so the bright patch's HIP copy stands alone.
///
/// Angular distance is a true great-circle metric — the dot product of the two
/// unit direction vectors, reusing the same equatorial frame as
/// `ra_dec_dist_to_cartesian` (with distance 1) — so it is correct at the poles
/// and across the RA=0/360 wrap, where a naive (Δra, Δdec) Euclidean distance
/// would badly under- or over-estimate the separation. A larger dot product is a
/// smaller angle, so the radius test is `dot ≥ cos(radius)`.
///
/// `bright_gaia` is assumed pre-filtered to the bright-Gaia prefilter, so this
/// is a brute-force nearest over a small set — no spatial index needed.
fn positional_gap_subtraction(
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

/// Evaluate the set formula over the parsed inputs:
///
///   stars = ((gaiaPlaced ∪ gcnsOnly) ∖ hipMatched ∖ famous) ∪ (hipBright ∖ famous)
///
/// with the TS counter semantics: per Gaia row, the hipMatched subtraction is
/// tested before the famous one; a bright Hipparcos row is famous only via
/// its cross-matched Gaia id.
///
/// `tau_v` is the Sun-side dust column (A_V, mag) to an equatorial position in pc. Every Gaia,
/// GCNS and Hipparcos star sheds it before its absolute magnitude, as `buildStars.ts` does, so
/// the runtime extinction is the only dimming it sees. `app_mag` stays observed: it ranks the
/// tier cut and matches constellation vertices against catalog magnitudes.
pub fn build_population(
    gaia: &[GaiaMainRow],
    gcns: &[GcnsRow],
    hip_rows: &[Hip2Row],
    hip_skipped: u64,
    hip_to_source_id: &FxHashMap<u32, u64>,
    famous_gaia: &FxHashSet<u64>,
    famous_hip: &FxHashSet<u32>,
    tau_v: &(impl Fn([f64; 3]) -> f64 + Sync),
) -> Population {
    // Gaia ids to subtract as famous — the curated Gaia set plus the Gaia twins
    // of the famous HIP stars (see `famous_gaia_subtraction`). Computed once and
    // tested by both the Gaia and GCNS loops.
    let famous_union = if EXTRA_DEDUP {
        famous_gaia_subtraction(famous_gaia, famous_hip, hip_to_source_id)
    } else {
        famous_gaia.clone()
    };

    // Inverse of the HIP→source_id crossmatch, so a Gaia-placed star can carry
    // its reverse HIP in the `ids` sidecar. The crossmatch is HIP-keyed and can
    // in rare cases send two HIPs to one source_id; the inverse then keeps an
    // arbitrary winner (last insertion wins), which is acceptable because this
    // reverse id is a display/identity hint, not a dedup key — the dedup keys
    // all flow the forward HIP→source_id direction.
    let source_id_to_hip: FxHashMap<u64, u32> =
        hip_to_source_id.iter().map(|(&hip, &sid)| (sid, hip)).collect();

    // hipMatched: Gaia ids that a PRESENT bright Hipparcos row resolves to.
    let hip_bright: Vec<&Hip2Row> = hip_rows.iter().filter(|r| r.hp_mag < HP_BRIGHT_CUT).collect();
    let hip_matched: FxHashSet<u64> =
        hip_bright.iter().filter_map(|r| hip_to_source_id.get(&r.hip).copied()).collect();

    // Crossmatch-gap fallback: bright Hipparcos stars the crossmatch never maps
    // leave their Gaia twin uncontested by hipMatched. Pair each such unmatched
    // bright star to its nearest bright Gaia source in position + magnitude, and
    // subtract that Gaia id positionally. The Gaia prefilter keeps the
    // brute-force nearest search cheap (a few thousand bright rows).
    let gap_subtracted = if EXTRA_DEDUP {
        let unmatched_bright_hip: Vec<&Hip2Row> =
            hip_bright.iter().copied().filter(|r| !hip_to_source_id.contains_key(&r.hip)).collect();
        let bright_gaia: Vec<&GaiaMainRow> =
            gaia.iter().filter(|r| r.g_mag <= GAP_MATCH_MAX_GAIA_MAG).collect();
        positional_gap_subtraction(
            &unmatched_bright_hip,
            &bright_gaia,
            GAP_MATCH_RADIUS_DEG,
            GAP_MATCH_MAG_WINDOW,
        )
    } else {
        FxHashSet::default()
    };

    let gcns_dist: FxHashMap<u64, f64> =
        gcns.iter().map(|r| (r.source_id, r.dist_pc)).collect();

    // Every Gaia main id — including rows later dropped for lacking a
    // distance — so GCNS-only detection matches the TS `mainSourceIds` set.
    let mut main_source_ids: FxHashSet<u64> =
        FxHashSet::with_capacity_and_hasher(gaia.len() * 2, Default::default());
    for row in gaia {
        main_source_ids.insert(row.source_id);
    }

    let mut drops = DropCounts { hip_non_positive_plx: hip_skipped, ..Default::default() };
    let mut stars: Vec<Star> = Vec::with_capacity(gaia.len() + gcns.len() + hip_bright.len());
    // Parallel to `stars`: every push into one pushes into the other in the
    // same iteration, and the distance cap below drops from both in lockstep.
    let mut ids: Vec<StarIds> = Vec::with_capacity(stars.capacity());

    // ── Gaia mains, in page order ─────────────────────────────────────────
    // The distance resolve + placement is pure per-row, so it parallelises;
    // the subtraction bookkeeping is three integer counters (order-free
    // sums). Chunked map + ordered flatten keeps the output order identical
    // to the sequential TS loop.
    let chunks: Vec<(Vec<Star>, Vec<StarIds>, u64, u64, u64, u64, u64)> = gaia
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
                // is both counts as hipGaiaSubtracted, per the TS comment); the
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
    // subtractions — so it matches the TS order exactly: there a GCNS row is
    // taper-dropped in the GCNS loop (before it enters `selectStars`), so a
    // taper-dropped row is never counted against any subtraction counter. The
    // decision is a pure hash of `source_id`, taken once here, so every tier
    // sees the same tapered set. `dist_pc` is the already-parsec GCNS distance,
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
        let gaia_famous = hip_to_source_id.get(&row.hip).is_some_and(|sid| famous_gaia.contains(sid));
        if gaia_famous || (EXTRA_DEDUP && famous_hip.contains(&row.hip)) {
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
        ids.push(StarIds { gaia: hip_to_source_id.get(&row.hip).copied(), hip: Some(row.hip) });
    }

    // ── Distance cap: drop far outliers before the grid is derived ────────
    // Mirror of the TS `MAX_STAR_DISTANCE_PC` filter (buildStars.ts), applied at
    // the same conceptual seam — after the population is assembled, before the
    // clamps, grid, and octree all read this same `stars` Vec. Capping here keeps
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

    // ── Counted clamps over the whole deduped population ──────────────────
    let clamps = stars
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
        });

    Population { stars, ids, drops, clamps }
}

/// Gaia DR3 Table 5.9: G_BP − G_RP = f(B−V), Horner form — port of
/// `tools/utils/color/bvToBpRp.ts`.
#[inline]
fn bv_to_bp_rp(bv: f64) -> f64 {
    0.06483 + bv * (1.575 + bv * (-0.7815 + bv * (0.5707 + bv * -0.176)))
}

/// Derive the shared quantization grid from the population bounding box —
/// port of `deriveGrid` (min corner origin, largest span + 1e-9 headroom).
pub fn derive_grid(stars: &[Star], morton_bits_per_axis: u32) -> Grid {
    if stars.is_empty() {
        return Grid { morton_bits_per_axis, cell_edge_pc: 1.0, origin: [0.0; 3] };
    }
    // min/max are associative + commutative over f64 (no NaNs reach here in
    // practice; a NaN would poison TS the same way), so the parallel
    // reduction is order-independent and thread-count-deterministic.
    let (min, max) = stars
        .par_iter()
        .map(|s| (s.position, s.position))
        .reduce(
            || ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]),
            |(mut lo, mut hi), (a, b)| {
                for k in 0..3 {
                    if a[k] < lo[k] {
                        lo[k] = a[k];
                    }
                    if b[k] > hi[k] {
                        hi[k] = b[k];
                    }
                }
                (lo, hi)
            },
        );
    let extent = (max[0] - min[0]).max(max[1] - min[1]).max(max[2] - min[2]);
    let cells = (1u64 << morton_bits_per_axis) as f64;
    let cell_edge_pc = if extent > 0.0 { extent * (1.0 + 1e-9) / cells } else { 1.0 };
    Grid { morton_bits_per_axis, cell_edge_pc, origin: min }
}

/// The octree bake's input: 3·n positions relative to the grid origin, absMag and colour per star.
/// `snap_population` snaps the two columns to their LUT bins; the seeded test input leaves them raw.
pub struct OctreeInput {
    pub positions: Vec<f64>,
    pub abs_mag: Vec<f32>,
    pub colour: Vec<f32>,
}

/// A magnitude snapped to its LUT bin centre, as the f32 the bake columns hold (buildStars.ts):
/// a blob's flux must sum what its records will draw, and a star past the LUT floor draws there.
pub(crate) fn snap_abs_mag(abs_mag: f64) -> f32 {
    lut_index_to_abs_mag(abs_mag_to_lut_index(abs_mag)) as f32
}

pub(crate) fn snap_colour(bp_rp: f64) -> f32 {
    color_idx_to_bp_rp(bp_rp_to_color_idx(bp_rp)) as f32
}

pub fn snap_population(stars: &[Star], grid: &Grid) -> OctreeInput {
    // TS would carry a NaN into every ancestor blob; a NaN here is a parse bug, so stop.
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

/// One quantized star, carrying everything a tier probe needs: the packed
/// 6-byte record, the Morton leaf cell, the selection sort rank, and the
/// precomputed flux terms for the aggregate mip (flux and flux-weighted
/// position/colour in leaf-cell grid units — computed once here instead of
/// once per probe × 25 probes).
pub struct QuantStar {
    pub morton: u32,
    /// Bit 31 = is-main; low 31 bits = rank (population index for
    /// supplements, brightness rank for mains). Sorting by
    /// `(morton, rank_field)` reproduces the TS per-probe stable sort of
    /// `[supplement…, brightest-k mains]` for every k at once — filtering a
    /// presorted array preserves relative order, which is exactly what a
    /// stable sort of the filtered subset would produce.
    pub rank_field: u32,
    pub record: u64,
    pub flux: f64,
    pub fx: f64,
    pub fy: f64,
    pub fz: f64,
    pub fc: f64,
}

pub const MAIN_BIT: u32 = 1 << 31;

#[allow(dead_code)] // v1 tier path, deleted with it (Task 11)
pub struct Quantized {
    /// All stars, sorted by (morton, supplement-before-main, rank).
    pub sorted: Vec<QuantStar>,
    /// Apparent magnitudes of main stars in brightness-rank order — rank r's
    /// appMag; `gCutMag` for a tier of k mains is `main_app_mags[k-1]`.
    pub main_app_mags: Vec<f64>,
    pub supplement_count: u32,
    pub grid: Grid,
}

/// Quantize every population star once and produce the selection-order sort
/// (see `QuantStar::rank_field`). Port of `quantizeStar` + the brightness
/// partition/sort in `buildStarCatalog`.
#[allow(dead_code)]
pub fn quantize_population(stars: &[Star], grid: Grid) -> Quantized {
    let cells = 1i64 << grid.morton_bits_per_axis;

    // Brightness ranks: stable parallel sort of main-star indices by appMag.
    // Stability matters — TS TimSort keeps population order on ties, and the
    // tie order decides which star sits at a tier's truncation boundary.
    let mut main_idx: Vec<u32> = (0..stars.len() as u32)
        .filter(|&i| !stars[i as usize].is_supplement)
        .collect();
    main_idx.par_sort_by(|&a, &b| {
        stars[a as usize]
            .app_mag
            .partial_cmp(&stars[b as usize].app_mag)
            .expect("NaN appMag would make the TS sort unspecified — refuse loudly")
    });
    let main_app_mags: Vec<f64> = main_idx.iter().map(|&i| stars[i as usize].app_mag).collect();
    let mut rank_of: Vec<u32> = vec![0; stars.len()];
    for (rank, &i) in main_idx.iter().enumerate() {
        rank_of[i as usize] = rank as u32 | MAIN_BIT;
    }
    let mut supp_rank = 0u32;
    for (i, s) in stars.iter().enumerate() {
        if s.is_supplement {
            rank_of[i] = supp_rank; // population order among supplements
            supp_rank += 1;
        }
    }

    let mut sorted: Vec<QuantStar> = stars
        .par_iter()
        .enumerate()
        .map(|(i, s)| {
            // Port of `quantizeStar`: cell = clamped floor(rel), offset =
            // clamped floor((rel − cell) · 1024).
            let mut cell = [0u32; 3];
            let mut offset = [0u32; 3];
            let mut grid_pos = [0f64; 3];
            for a in 0..3 {
                let rel = (s.position[a] - grid.origin[a]) / grid.cell_edge_pc;
                let c = (rel.floor() as i64).clamp(0, cells - 1);
                let o = (((rel - c as f64) * 1024.0).floor() as i64).clamp(0, 1023);
                cell[a] = c as u32;
                offset[a] = o as u32;
                // Leaf-cell grid units for the flux centroid, exactly the TS
                // frame: cell + offset/1024.
                grid_pos[a] = c as f64 + o as f64 / 1024.0;
            }
            // Flux the RECORD represents — dequantized stored index, not the raw
            // magnitude — so an aggregate sums exactly what its refined leaves
            // deposit (flux conservation across LOD; see octree.rs / the TS
            // buildStarOctree leaf construction).
            let abs_mag_idx = abs_mag_to_lut_index(s.abs_mag);
            let flux = 10f64.powf(-0.4 * lut_index_to_abs_mag(abs_mag_idx));
            QuantStar {
                morton: morton_encode3(cell[0], cell[1], cell[2]),
                rank_field: rank_of[i],
                record: pack_star_record(
                    offset[0],
                    offset[1],
                    offset[2],
                    abs_mag_idx,
                    bp_rp_to_color_idx(s.bp_rp),
                ),
                flux,
                fx: flux * grid_pos[0],
                fy: flux * grid_pos[1],
                fz: flux * grid_pos[2],
                fc: flux * s.bp_rp,
            }
        })
        .collect();

    // (morton, rank_field) is unique per star (ranks are unique within each
    // class and the class bit separates them), so an unstable parallel sort
    // is still fully deterministic.
    sorted.par_sort_unstable_by_key(|q| ((q.morton as u64) << 32) | q.rank_field as u64);

    Quantized { sorted, main_app_mags, supplement_count: supp_rank, grid }
}

#[cfg(test)]
mod tests {
    use super::*;

    // Synthetic-row constructors — source_ids and HIPs chosen well outside the
    // famous sets the tests pass so nothing is famous-subtracted unless a test asks
    // for it. All distances default inside the taper-start radius so a GCNS row
    // is never thinned by the outer taper. Every row carries a finite G so it
    // survives the missing-photometry guard unless a test overrides it.
    fn gaia_row(source_id: u64, ra: f64, dec: f64, dist_pc: f64, g_mag: f64) -> GaiaMainRow {
        GaiaMainRow {
            source_id,
            ra_deg: ra,
            dec_deg: dec,
            g_mag,
            bp_rp: 0.5,
            r_med_geo: None,
            r_med_photogeo: Some(dist_pc),
        }
    }

    fn gcns_row(source_id: u64, ra: f64, dec: f64, dist_pc: f64, g_mag: f64) -> GcnsRow {
        GcnsRow { source_id, ra_deg: ra, dec_deg: dec, dist_pc, g_mag, bp_rp: 0.5 }
    }

    fn hip_row(hip: u32, ra: f64, dec: f64, dist_pc: f64, hp_mag: f64) -> Hip2Row {
        Hip2Row { hip, ra_deg: ra, dec_deg: dec, dist_pc, hp_mag, bv: 0.5 }
    }

    fn xmatch(pairs: &[(u32, u64)]) -> FxHashMap<u32, u64> {
        pairs.iter().copied().collect()
    }

    #[test]
    fn every_loop_sheds_the_dust_column_by_its_band_coefficients() {
        let gaia = vec![gaia_row(1001, 10.0, 20.0, 50.0, 9.0)];
        let gcns = vec![gcns_row(2002, 30.0, 40.0, 50.0, 12.0)];
        let hip = vec![hip_row(900_001, 50.0, 60.0, 50.0, 3.0)];
        let clear = build_population(&gaia, &gcns, &hip, 0, &FxHashMap::default(), &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);
        let dusty = build_population(&gaia, &gcns, &hip, 0, &FxHashMap::default(), &FxHashSet::default(), &FxHashSet::default(), &|_| 2.0);

        let shed = |i: usize| {
            let (c, d) = (&clear.stars[i], &dusty.stars[i]);
            (c.abs_mag - d.abs_mag, c.bp_rp - d.bp_rp)
        };
        for i in 0..2 {
            let (mag, colour) = shed(i);
            assert!((mag - 2.0 * GAIA_G_PER_AV).abs() < 1e-12);
            assert!((colour - 2.0 * GAIA_BP_RP_PER_AV).abs() < 1e-12);
        }
        assert!((shed(2).0 - 2.0 * HIPPARCOS_HP_PER_AV).abs() < 1e-12);
        assert_eq!(dusty.stars[2].bp_rp, bv_to_bp_rp(0.5 - 2.0 / EXTINCTION_BUILD_RV));
        assert_eq!(dusty.stars[0].app_mag, 9.0);
    }

    // ── Task 3: the ids sidecar ───────────────────────────────────────────

    #[test]
    fn ids_stay_parallel_to_stars_across_all_three_loops() {
        // One row from each loop: a Gaia main, a GCNS-only supplement (its
        // source_id absent from the Gaia set), and a bright Hipparcos row whose
        // HIP the crossmatch resolves to a Gaia id not present among the Gaia
        // rows (so its hipMatched membership subtracts nothing).
        let gaia = vec![gaia_row(1001, 10.0, 20.0, 50.0, 9.0)];
        let gcns = vec![gcns_row(2002, 30.0, 40.0, 50.0, 12.0)];
        let hip = vec![hip_row(900_001, 50.0, 60.0, 50.0, 3.0)];
        let xm = xmatch(&[(900_001, 3003)]);

        let pop = build_population(&gaia, &gcns, &hip, 0, &xm, &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);

        assert_eq!(pop.stars.len(), 3);
        assert_eq!(pop.ids.len(), pop.stars.len());
        // Gaia main: its own source_id, no reverse HIP.
        assert_eq!(pop.ids[0], StarIds { gaia: Some(1001), hip: None });
        // GCNS-only supplement: its own source_id, no reverse HIP.
        assert_eq!(pop.ids[1], StarIds { gaia: Some(2002), hip: None });
        // Hipparcos bright: its own HIP, plus the crossmatched Gaia id.
        assert_eq!(pop.ids[2], StarIds { gaia: Some(3003), hip: Some(900_001) });
    }

    #[test]
    fn distance_cap_drops_a_star_and_its_ids_in_lockstep() {
        // Two Gaia mains along the same ray (ra=dec=0 ⇒ |position| == dist_pc):
        // one inside the cap, one past MAX_STAR_DISTANCE_PC.
        let gaia = vec![
            gaia_row(1001, 0.0, 0.0, 50.0, 9.0),
            gaia_row(1002, 0.0, 0.0, MAX_STAR_DISTANCE_PC + 1000.0, 9.0),
        ];
        let pop = build_population(&gaia, &[], &[], 0, &FxHashMap::default(), &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);

        assert_eq!(pop.stars.len(), 1);
        assert_eq!(pop.ids.len(), 1);
        assert_eq!(pop.drops.far_distance, 1);
        // The surviving row is the near one, and its ids rode along.
        assert_eq!(pop.ids[0], StarIds { gaia: Some(1001), hip: None });
    }

    // ── Task 4: famous subtraction = Gaia ∪ HIP ───────────────────────────

    #[test]
    fn famous_gaia_subtraction_unions_hip_resolved_ids() {
        // A famous HIP with a crossmatch entry contributes the Gaia id it
        // resolves to; a famous HIP without one contributes nothing.
        let famous_gaia: FxHashSet<u64> = FxHashSet::default();
        let famous_hip: FxHashSet<u32> = [5u32].into_iter().collect();
        let xm = xmatch(&[(5, 999)]);

        let result = famous_gaia_subtraction(&famous_gaia, &famous_hip, &xm);
        assert!(result.contains(&999));

        // HIP 7 is famous but absent from the crossmatch → adds no Gaia id.
        let famous_hip_unmatched: FxHashSet<u32> = [7u32].into_iter().collect();
        let result = famous_gaia_subtraction(&famous_gaia, &famous_hip_unmatched, &xm);
        assert!(result.is_empty());
    }

    #[test]
    #[ignore = "EXTRA_DEDUP is off until the TS bake is matched"]
    fn hip_only_famous_star_is_subtracted_from_the_bin() {
        // Sirius (HIP 32349) is a famous HIP but has no Gaia row —
        // Gaia saturates on it — so no crossmatch entry exists. Only the direct
        // row.hip ∈ famous_hip check can subtract it from the bright patch.
        let hip = vec![hip_row(32349, 101.3, -16.7, 2.64, -1.46)];
        let pop = build_population(&[], &[], &hip, 0, &FxHashMap::default(), &FxHashSet::default(), &[32349u32].into_iter().collect(), &|_| 0.0);

        assert!(pop.stars.is_empty());
        assert_eq!(pop.drops.famous_subtracted, 1);
    }

    // ── Task 5: crossmatch-gap positional fallback ────────────────────────

    // Angular offset in degrees, as a fraction of one arcsecond, applied along
    // RA at the equator (cos dec = 1 there ⇒ RA degrees are true angle).
    fn arcsec(n: f64) -> f64 {
        n / 3600.0
    }

    #[test]
    fn positional_gap_subtraction_matches_a_bright_gaia_twin_within_radius_and_mag_window() {
        let hip = hip_row(500_001, 100.0, 0.0, 100.0, 3.0);
        // ~10 arcsec away (inside 30), G within 1 mag of Hp.
        let gaia = gaia_row(88_888, 100.0 + arcsec(10.0), 0.0, 100.0, 3.2);
        let result = positional_gap_subtraction(
            &[&hip],
            &[&gaia],
            GAP_MATCH_RADIUS_DEG,
            GAP_MATCH_MAG_WINDOW,
        );
        assert!(result.contains(&88_888));
    }

    #[test]
    fn positional_gap_subtraction_rejects_a_gaia_row_outside_the_radius() {
        let hip = hip_row(500_001, 100.0, 0.0, 100.0, 3.0);
        // ~72 arcsec away, well beyond the 30 arcsec radius.
        let gaia = gaia_row(88_888, 100.0 + arcsec(72.0), 0.0, 100.0, 3.0);
        let result = positional_gap_subtraction(
            &[&hip],
            &[&gaia],
            GAP_MATCH_RADIUS_DEG,
            GAP_MATCH_MAG_WINDOW,
        );
        assert!(result.is_empty());
    }

    #[test]
    fn positional_gap_subtraction_rejects_a_gaia_row_outside_the_mag_window() {
        let hip = hip_row(500_001, 100.0, 0.0, 100.0, 3.0);
        // Positionally on top of the star, but |Hp − G| = 2 > 1 mag window.
        let gaia = gaia_row(88_888, 100.0 + arcsec(5.0), 0.0, 100.0, 5.0);
        let result = positional_gap_subtraction(
            &[&hip],
            &[&gaia],
            GAP_MATCH_RADIUS_DEG,
            GAP_MATCH_MAG_WINDOW,
        );
        assert!(result.is_empty());
    }

    #[test]
    #[ignore = "EXTRA_DEDUP is off until the TS bake is matched"]
    fn crossmatch_gap_fallback_dedupes_a_synthetic_missing_xmatch_bright_star() {
        // A bright Hipparcos star with no crossmatch row (so the forward
        // hipMatched path never subtracts its Gaia twin), plus its Gaia twin
        // ~8 arcsec away with a matching magnitude. Only the positional fallback
        // can dedupe the pair.
        let hip = vec![hip_row(500_001, 100.0, 0.0, 100.0, 3.0)];
        let gaia = vec![gaia_row(88_888, 100.0 + arcsec(8.0), 0.0, 100.0, 3.1)];
        let pop = build_population(&gaia, &[], &hip, 0, &FxHashMap::default(), &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);

        // The Gaia twin is gone; the star appears exactly once, as the
        // Hipparcos version, counted against the gap counter (not famous).
        assert_eq!(pop.stars.len(), 1);
        assert_eq!(pop.drops.positional_gap_subtracted, 1);
        assert_eq!(pop.drops.famous_subtracted, 0);
        assert_eq!(pop.ids[0], StarIds { gaia: None, hip: Some(500_001) });
    }

    // ── Missing-photometry drop (Gaia + GCNS loops) ───────────────────────

    fn no_hip() -> (Vec<Hip2Row>, FxHashMap<u32, u64>) {
        (Vec::new(), FxHashMap::default())
    }

    #[test]
    fn gaia_main_row_with_nan_g_mag_is_dropped_and_counted() {
        // A resolvable distance but a missing (NaN) G magnitude — the empty
        // `phot_g_mean_mag` cell case. Without the guard this row would place
        // a fake beacon star (absMag quantizes NaN to the brightest LUT bin).
        let gaia = vec![GaiaMainRow {
            source_id: 42,
            ra_deg: 10.0,
            dec_deg: 20.0,
            g_mag: f64::NAN,
            bp_rp: 0.7,
            r_med_geo: None,
            r_med_photogeo: Some(20.0),
        }];
        let (hip_rows, hip_to_source_id) = no_hip();
        let pop = build_population(&gaia, &[], &hip_rows, 0, &hip_to_source_id, &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);

        assert_eq!(pop.stars.len(), 0);
        assert_eq!(pop.drops.no_photometry, 1);
    }

    #[test]
    fn gcns_supplement_row_with_nan_g_mag_is_dropped_and_counted() {
        // Same guard on the GCNS-only supplement loop — a row inside the
        // taper start (kept unconditionally by `keep_star`) still must not
        // join the population without a real G magnitude.
        let gcns = vec![GcnsRow {
            source_id: 99,
            ra_deg: 60.0,
            dec_deg: -20.0,
            dist_pc: 10.0,
            g_mag: f64::NAN,
            bp_rp: 1.0,
        }];
        let (hip_rows, hip_to_source_id) = no_hip();
        let pop = build_population(&[], &gcns, &hip_rows, 0, &hip_to_source_id, &FxHashSet::default(), &FxHashSet::default(), &|_| 0.0);

        assert_eq!(pop.stars.len(), 0);
        assert_eq!(pop.drops.no_photometry, 1);
    }
}
