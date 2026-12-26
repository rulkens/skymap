//! Tests for the population assembly: synthetic Gaia, GCNS and Hipparcos rows through `build_population`.

use super::assemble::{
    build_population, bv_to_bp_rp, PopulationInputs, GAP_MATCH_MAG_WINDOW, GAP_MATCH_RADIUS_DEG,
    MAX_STAR_DISTANCE_PC,
};
use super::dedup::{famous_gaia_subtraction, positional_gap_subtraction};
use super::StarIds;
use crate::input::dust::{
    EXTINCTION_BUILD_RV, GAIA_BP_RP_PER_AV, GAIA_G_PER_AV, HIPPARCOS_HP_PER_AV,
};
use crate::input::parse::{GaiaMainRow, GcnsRow, Hip2Row};
use rustc_hash::{FxHashMap, FxHashSet};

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
    GcnsRow {
        source_id,
        ra_deg: ra,
        dec_deg: dec,
        dist_pc,
        g_mag,
        bp_rp: 0.5,
    }
}

fn hip_row(hip: u32, ra: f64, dec: f64, dist_pc: f64, hp_mag: f64) -> Hip2Row {
    Hip2Row {
        hip,
        ra_deg: ra,
        dec_deg: dec,
        dist_pc,
        hp_mag,
        bv: 0.5,
    }
}

fn xmatch(pairs: &[(u32, u64)]) -> FxHashMap<u32, u64> {
    pairs.iter().copied().collect()
}

#[test]
fn every_loop_sheds_the_dust_column_by_its_band_coefficients() {
    let gaia = vec![gaia_row(1001, 10.0, 20.0, 50.0, 9.0)];
    let gcns = vec![gcns_row(2002, 30.0, 40.0, 50.0, 12.0)];
    let hip = vec![hip_row(900_001, 50.0, 60.0, 50.0, 3.0)];
    let clear = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &gcns,
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &FxHashMap::default(),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );
    let dusty = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &gcns,
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &FxHashMap::default(),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 2.0,
    );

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
    assert_eq!(
        dusty.stars[2].bp_rp,
        bv_to_bp_rp(0.5 - 2.0 / EXTINCTION_BUILD_RV)
    );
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

    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &gcns,
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &xm,
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );

    assert_eq!(pop.stars.len(), 3);
    assert_eq!(pop.ids.len(), pop.stars.len());
    // Gaia main: its own source_id, no reverse HIP.
    assert_eq!(
        pop.ids[0],
        StarIds {
            gaia: Some(1001),
            hip: None
        }
    );
    // GCNS-only supplement: its own source_id, no reverse HIP.
    assert_eq!(
        pop.ids[1],
        StarIds {
            gaia: Some(2002),
            hip: None
        }
    );
    // Hipparcos bright: its own HIP, plus the crossmatched Gaia id.
    assert_eq!(
        pop.ids[2],
        StarIds {
            gaia: Some(3003),
            hip: Some(900_001)
        }
    );
}

#[test]
fn distance_cap_drops_a_star_and_its_ids_in_lockstep() {
    // Two Gaia mains along the same ray (ra=dec=0 ⇒ |position| == dist_pc):
    // one inside the cap, one past MAX_STAR_DISTANCE_PC.
    let gaia = vec![
        gaia_row(1001, 0.0, 0.0, 50.0, 9.0),
        gaia_row(1002, 0.0, 0.0, MAX_STAR_DISTANCE_PC + 1000.0, 9.0),
    ];
    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &[],
            hip_rows: &[],
            hip_skipped: 0,
            hip_to_source_id: &FxHashMap::default(),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );

    assert_eq!(pop.stars.len(), 1);
    assert_eq!(pop.ids.len(), 1);
    assert_eq!(pop.drops.far_distance, 1);
    // The surviving row is the near one, and its ids rode along.
    assert_eq!(
        pop.ids[0],
        StarIds {
            gaia: Some(1001),
            hip: None
        }
    );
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
fn hip_only_famous_star_is_subtracted_from_the_bin() {
    // Sirius (HIP 32349) is a famous HIP but has no Gaia row —
    // Gaia saturates on it — so no crossmatch entry exists. Only the direct
    // row.hip ∈ famous_hip check can subtract it from the bright patch.
    let hip = vec![hip_row(32349, 101.3, -16.7, 2.64, -1.46)];
    let pop = build_population(
        PopulationInputs {
            gaia: &[],
            gcns: &[],
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &FxHashMap::default(),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &[32349u32].into_iter().collect(),
        },
        &|_| 0.0,
    );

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
    // ~10 arcsec away (inside the radius), G within 1 mag of Hp.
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
    // ~72 arcsec away, well beyond the 40 arcsec radius.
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
    // Positionally on top of the star, but |Hp − G| = 2 > the 1.2 mag window.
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
fn matched_hip_star_crossmatched_to_a_faint_neighbour_still_loses_its_bright_gaia_twin() {
    // β Lep case: the crossmatch points at a faint 0.6 arcsec neighbour, while
    // the real bright twin sits 2 arcsec away and would otherwise survive.
    let hip = vec![hip_row(500_001, 100.0, 0.0, 100.0, 3.0)];
    let gaia = vec![
        gaia_row(77_777, 100.0 + arcsec(0.6), 0.0, 100.0, 7.5),
        gaia_row(88_888, 100.0 + arcsec(2.0), 0.0, 100.0, 3.1),
    ];
    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &[],
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &xmatch(&[(500_001, 77_777)]),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );
    assert_eq!(pop.drops.positional_gap_subtracted, 1);
    assert!(!pop.ids.iter().any(|i| i.gaia == Some(88_888)));
}

#[test]
fn crossmatch_gap_fallback_dedupes_a_synthetic_missing_xmatch_bright_star() {
    // A bright Hipparcos star with no crossmatch row (so the forward
    // hipMatched path never subtracts its Gaia twin), plus its Gaia twin
    // ~8 arcsec away with a matching magnitude. Only the positional fallback
    // can dedupe the pair.
    let hip = vec![hip_row(500_001, 100.0, 0.0, 100.0, 3.0)];
    let gaia = vec![gaia_row(88_888, 100.0 + arcsec(8.0), 0.0, 100.0, 3.1)];
    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &[],
            hip_rows: &hip,
            hip_skipped: 0,
            hip_to_source_id: &FxHashMap::default(),
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );

    // The Gaia twin is gone; the star appears exactly once, as the
    // Hipparcos version, counted against the gap counter (not famous).
    assert_eq!(pop.stars.len(), 1);
    assert_eq!(pop.drops.positional_gap_subtracted, 1);
    assert_eq!(pop.drops.famous_subtracted, 0);
    assert_eq!(
        pop.ids[0],
        StarIds {
            gaia: None,
            hip: Some(500_001)
        }
    );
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
    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &[],
            hip_rows: &hip_rows,
            hip_skipped: 0,
            hip_to_source_id: &hip_to_source_id,
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );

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
    let pop = build_population(
        PopulationInputs {
            gaia: &[],
            gcns: &gcns,
            hip_rows: &hip_rows,
            hip_skipped: 0,
            hip_to_source_id: &hip_to_source_id,
            famous_gaia: &FxHashSet::default(),
            famous_hip: &FxHashSet::default(),
        },
        &|_| 0.0,
    );

    assert_eq!(pop.stars.len(), 0);
    assert_eq!(pop.drops.no_photometry, 1);
}
