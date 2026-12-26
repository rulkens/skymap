//! Tests for the constellation build stage; the vendored-file test reads `data/raw`.

use super::artifact::{build_artifact, constellation_label_anchor};
use super::lines::{ConstellationLine, GeoJson};
use super::names::latin_name_in_table;
use super::resolve::{
    resolve_vertex, to_f32, ResolveError, ResolvedVertex, SkyVertex, DEFAULT_TOL_ARCMIN,
};
use super::seeds::{famous_dedup_ids, FamousSeed, FamousSeedEntry, OverrideEntry, Overrides};
use crate::input::population::{
    ra_dec_dist_to_cartesian, ClampCounts, DropCounts, Population, Star, StarIds,
};

// Build a minimal Population from (position, app_mag, ids) triples. drops /
// clamps are irrelevant to the resolver, so they default.
fn pop_from(rows: Vec<(Star, StarIds)>) -> Population {
    let (stars, ids): (Vec<Star>, Vec<StarIds>) = rows.into_iter().unzip();
    Population {
        stars,
        ids,
        drops: DropCounts::default(),
        clamps: ClampCounts::default(),
    }
}

fn star_at(ra: f64, dec: f64, dist_pc: f64, app_mag: f64) -> Star {
    Star {
        position: ra_dec_dist_to_cartesian(ra, dec, dist_pc),
        abs_mag: 0.0,
        bp_rp: 0.5,
        app_mag,
        is_supplement: false,
    }
}

fn famous(entries: Vec<FamousSeedEntry>) -> FamousSeed {
    FamousSeed { entries }
}

fn famous_entry(ra: f64, dec: f64, dist_pc: f64, mag_v: f64) -> FamousSeedEntry {
    FamousSeedEntry {
        ra,
        dec,
        distance_pc: dist_pc,
        mag_v,
        gaia_dr3: None,
        hip: None,
        hip_companions: vec![],
    }
}

#[test]
fn dedup_ids_take_non_null_gaia_and_hip_with_companions() {
    let mut a = famous_entry(0.0, 0.0, 1.0, 0.0);
    a.gaia_dr3 = Some("5853498713190525696".into());
    a.hip = Some(70890);
    let mut b = famous_entry(0.0, 0.0, 1.0, 0.0);
    b.hip = Some(71683);
    b.hip_companions = vec![71681];
    let sun = famous_entry(0.0, 0.0, 0.0, 0.0);
    let (gaia, hip) = famous_dedup_ids(&famous(vec![a, b, sun]));
    assert_eq!(gaia, [5853498713190525696u64].into_iter().collect());
    assert_eq!(hip, [70890u32, 71683, 71681].into_iter().collect());
}

// Orion endpoints: one resolved from the famous seed (step 1), one from the
// bright population (step 2). app_mag identifies which source placed it; the
// radial distance |pos| and the sign of z (from dec) confirm it is the right
// star without recomputing the cartesian via the source's own formula.
#[test]
fn orion_resolves_bright_endpoints_via_seed_and_population() {
    // Betelgeuse — in the famous seed only.
    let betelgeuse = famous_entry(88.7929, 7.4071, 168.0, 0.42);
    let fam = famous(vec![betelgeuse]);
    // Rigel — a bright population star (dec < 0), absent from the seed.
    let pop = pop_from(vec![(
        star_at(78.6345, -8.2016, 264.0, 0.13),
        StarIds {
            gaia: Some(1),
            hip: Some(24436),
        },
    )]);
    let overrides = Overrides::default();

    let vb = resolve_vertex(
        SkyVertex {
            constellation: "Orion",
            vertex_index: 0,
            ra_deg: 88.7929,
            dec_deg: 7.4071,
        },
        &fam,
        &pop,
        &overrides,
        DEFAULT_TOL_ARCMIN,
    )
    .expect("Betelgeuse resolves from the seed")
    .vertex;
    assert!((vb.app_mag - 0.42).abs() < 1e-4, "seed magnitude used");
    let rb = (vb.pos_pc[0].powi(2) + vb.pos_pc[1].powi(2) + vb.pos_pc[2].powi(2)).sqrt();
    assert!((rb - 168.0).abs() < 0.5, "seed distance, got {rb}");
    assert!(vb.pos_pc[2] > 0.0, "north-declination star has +z");

    let vr = resolve_vertex(
        SkyVertex {
            constellation: "Orion",
            vertex_index: 1,
            ra_deg: 78.6345,
            dec_deg: -8.2016,
        },
        &fam,
        &pop,
        &overrides,
        DEFAULT_TOL_ARCMIN,
    )
    .expect("Rigel resolves from the population")
    .vertex;
    assert!(
        (vr.app_mag - 0.13).abs() < 1e-4,
        "population magnitude used"
    );
    let rr = (vr.pos_pc[0].powi(2) + vr.pos_pc[1].powi(2) + vr.pos_pc[2].powi(2)).sqrt();
    assert!((rr - 264.0).abs() < 0.5, "population distance, got {rr}");
    assert!(vr.pos_pc[2] < 0.0, "south-declination star has -z");
}

// A star prep-1 subtracted from the bin (a Big Dipper star) is absent from
// the population but present in the seed. Even with a decoy population star
// sitting at the same sky position (but a different distance/magnitude), the
// seed must win — that is where the labelled body renders.
#[test]
fn famous_subtracted_endpoint_resolves_from_seed_not_population() {
    let dubhe = famous_entry(165.9319, 61.7510, 37.7, 1.79);
    let fam = famous(vec![dubhe]);
    // Decoy: bright, angularly on top of Dubhe, but at 500 pc / mag 2.0.
    let pop = pop_from(vec![(
        star_at(165.94, 61.75, 500.0, 2.0),
        StarIds {
            gaia: Some(2),
            hip: None,
        },
    )]);

    let v = resolve_vertex(
        SkyVertex {
            constellation: "Ursa Major",
            vertex_index: 0,
            ra_deg: 165.9319,
            dec_deg: 61.7510,
        },
        &fam,
        &pop,
        &Overrides::default(),
        DEFAULT_TOL_ARCMIN,
    )
    .expect("resolves from the seed")
    .vertex;
    assert!(
        (v.app_mag - 1.79).abs() < 1e-4,
        "seed magnitude, not decoy 2.0"
    );
    let r = (v.pos_pc[0].powi(2) + v.pos_pc[1].powi(2) + v.pos_pc[2].powi(2)).sqrt();
    assert!(
        (r - 37.7).abs() < 0.5,
        "seed distance ~37.7 pc, not decoy 500, got {r}"
    );
}

// An override carrying a `hip` (instead of a literal `position_pc`) resolves
// through `resolve_hip`: the vertex lands at the POPULATION star's own
// position/magnitude, not the override's own ra/dec. The population star
// sits far from the vertex's sky coordinate (well outside step 2's angular
// tolerance), so step 2 can't claim it first — only the hip lookup in step 3
// does.
#[test]
fn override_hip_resolves_via_population_ids() {
    let overrides = Overrides {
        overrides: vec![OverrideEntry {
            constellation: "Orion".into(),
            ra: 100.0,
            dec: 20.0,
            hip: Some(99),
            position_pc: None,
            app_mag: None,
        }],
    };
    // Far from the vertex (100.0, 20.0) — outside DEFAULT_TOL_ARCMIN, so step
    // 2 does not match it; only the hip lookup can place this vertex.
    let pop = pop_from(vec![(
        star_at(200.0, -30.0, 50.0, 3.3),
        StarIds {
            gaia: Some(7),
            hip: Some(99),
        },
    )]);

    let v = resolve_vertex(
        SkyVertex {
            constellation: "Orion",
            vertex_index: 5,
            ra_deg: 100.0,
            dec_deg: 20.0,
        },
        &famous(vec![]),
        &pop,
        &overrides,
        DEFAULT_TOL_ARCMIN,
    )
    .expect("resolves via the override's hip lookup")
    .vertex;
    assert!(
        (v.app_mag - 3.3).abs() < 1e-4,
        "population star's own magnitude used"
    );
    let r = (v.pos_pc[0].powi(2) + v.pos_pc[1].powi(2) + v.pos_pc[2].powi(2)).sqrt();
    assert!(
        (r - 50.0).abs() < 0.5,
        "population star's own distance ~50 pc, got {r}"
    );
}

// A vertex with no famous / population match, but a seeded position override
// for its constellation + coordinate, resolves via the override.
#[test]
fn off_star_vertex_trips_the_override_path() {
    let overrides = Overrides {
        overrides: vec![OverrideEntry {
            constellation: "Orion".into(),
            ra: 90.0,
            dec: 10.0,
            hip: None,
            position_pc: Some([1.0, 2.0, 3.0]),
            app_mag: Some(4.5),
        }],
    };
    let v = resolve_vertex(
        SkyVertex {
            constellation: "Orion",
            vertex_index: 3,
            ra_deg: 90.0,
            dec_deg: 10.0,
        },
        &famous(vec![]),
        &pop_from(vec![]),
        &overrides,
        DEFAULT_TOL_ARCMIN,
    )
    .expect("resolves via the override")
    .vertex;
    assert_eq!(v.pos_pc, [1.0, 2.0, 3.0]);
    assert!((v.app_mag - 4.5).abs() < 1e-4);
}

// The label anchor sits at the MEDIAN vertex distance, so one far outlier
// can't drag it off the figure. Four vertices near +x at 100 pc plus one at
// 1000 pc: sorted distances [100,100,100,100,1000] have median 100 (the
// mean, 280, is the wrong answer this test exists to reject).
#[test]
fn median_anchor_resists_one_distant_outlier() {
    let v = |ra: f64, dec: f64, dist: f64| ResolvedVertex {
        pos_pc: to_f32(ra_dec_dist_to_cartesian(ra, dec, dist)),
        app_mag: 2.0,
    };
    let verts = vec![
        v(1.0, 1.0, 100.0),
        v(-1.0, 1.0, 100.0),
        v(1.0, -1.0, 100.0),
        v(-1.0, -1.0, 100.0),
        v(0.0, 0.0, 1000.0),
    ];
    let anchor = constellation_label_anchor(&verts);
    let radial = (anchor[0].powi(2) + anchor[1].powi(2) + anchor[2].powi(2)).sqrt();
    // Median ~100, decisively not the mean ~280.
    assert!(
        (radial - 100.0).abs() < 2.0,
        "radial should be the median ~100, got {radial}"
    );
    // Direction inside the figure's span: all vertices cluster around +x.
    assert!(anchor[0] > 0.0, "anchor points toward the figure (+x)");
    let dot_x = anchor[0] as f64 / radial as f64;
    assert!(
        dot_x > 0.999,
        "anchor direction ~+x (within the vertex cone), dot {dot_x}"
    );
}

// No seed, no population, no override → hard error carrying the nearest miss.
// The only famous star sits ~100' away (1.667° in declination), so the
// reported nearest_miss must be finite and around that.
#[test]
fn unresolvable_vertex_is_a_hard_error_naming_the_nearest_miss() {
    let fam = famous(vec![famous_entry(90.0, 10.0 + 100.0 / 60.0, 100.0, 3.0)]);
    let err = resolve_vertex(
        SkyVertex {
            constellation: "Lyra",
            vertex_index: 7,
            ra_deg: 90.0,
            dec_deg: 10.0,
        },
        &fam,
        &pop_from(vec![]),
        &Overrides::default(),
        DEFAULT_TOL_ARCMIN,
    )
    .expect_err("no candidate within tolerance");
    match err {
        ResolveError::Unresolvable {
            constellation,
            vertex_index,
            nearest_miss_arcmin,
            ..
        } => {
            assert_eq!(constellation, "Lyra");
            assert_eq!(vertex_index, 7);
            assert!(
                (90.0..110.0).contains(&nearest_miss_arcmin),
                "nearest miss ~100', got {nearest_miss_arcmin}"
            );
        }
    }
}

// build_artifact must not stop at the first unresolvable vertex — curating
// the override seed one build per miss is a multi-minute round trip per
// fix. Two lines, each with one unresolvable vertex (no seed/population/
// override candidate anywhere near either), must both be reported by a
// single build_artifact call.
#[test]
fn build_artifact_collects_every_unresolvable_vertex_not_just_the_first() {
    let lines = vec![
        ConstellationLine {
            name: "Andromeda".to_string(),
            vertices: vec![[10.0, 20.0], [200.0, -50.0]],
        },
        ConstellationLine {
            name: "Lyra".to_string(),
            vertices: vec![[90.0, 10.0], [300.0, 60.0]],
        },
    ];
    let fam = famous(vec![]);
    let pop = pop_from(vec![]);
    let overrides = Overrides::default();

    let errors = build_artifact(&lines, &fam, &pop, &overrides)
        .expect_err("no candidates anywhere, every vertex is unresolvable");

    assert_eq!(
        errors.len(),
        4,
        "one error per unresolvable vertex, got {errors:?}"
    );

    let names_and_indices: Vec<(String, usize)> = errors
        .iter()
        .map(|e| {
            let ResolveError::Unresolvable {
                constellation,
                vertex_index,
                ..
            } = e;
            (constellation.clone(), *vertex_index)
        })
        .collect();
    assert!(
        names_and_indices.contains(&("Andromeda".to_string(), 0)),
        "{names_and_indices:?}"
    );
    assert!(
        names_and_indices.contains(&("Andromeda".to_string(), 1)),
        "{names_and_indices:?}"
    );
    assert!(
        names_and_indices.contains(&("Lyra".to_string(), 0)),
        "{names_and_indices:?}"
    );
    assert!(
        names_and_indices.contains(&("Lyra".to_string(), 1)),
        "{names_and_indices:?}"
    );
}

// Override entries rot silently as Gaia coverage improves: an entry no vertex
// reaches anymore is dead weight. build_artifact must report which overrides
// were consumed so the unused ones can be pruned. Two Orion vertices — the
// first placed by an override (USED), the second sitting on a population star
// and resolving at step 2 (touching no override) — plus a second override
// keyed to a coordinate no vertex visits (UNUSED).
#[test]
fn build_artifact_identifies_the_unused_override() {
    let lines = vec![ConstellationLine {
        name: "Orion".to_string(),
        vertices: vec![[90.0, 10.0], [80.0, -5.0]],
    }];
    let fam = famous(vec![]);
    // A bright population star exactly under the second vertex, so it resolves
    // via step 2 and never consults an override.
    let pop = pop_from(vec![(
        star_at(80.0, -5.0, 100.0, 2.0),
        StarIds {
            gaia: Some(1),
            hip: None,
        },
    )]);
    let overrides = Overrides {
        overrides: vec![
            // index 0 — placed the first vertex: USED.
            OverrideEntry {
                constellation: "Orion".into(),
                ra: 90.0,
                dec: 10.0,
                hip: None,
                position_pc: Some([1.0, 2.0, 3.0]),
                app_mag: Some(4.5),
            },
            // index 1 — keyed to a vertex the figure never has: UNUSED.
            OverrideEntry {
                constellation: "Orion".into(),
                ra: 200.0,
                dec: -40.0,
                hip: None,
                position_pc: Some([4.0, 5.0, 6.0]),
                app_mag: Some(4.9),
            },
        ],
    };

    let (_artifact, usage) =
        build_artifact(&lines, &fam, &pop, &overrides).expect("every vertex resolves");

    assert_eq!(usage.total(), 2);
    assert_eq!(
        usage.used_count(),
        1,
        "only the first override was consumed"
    );
    assert_eq!(
        usage.unused_indices(),
        vec![1],
        "the second override is dead weight and must be named"
    );
}

// Every feature id in the REAL vendored line data must resolve through the
// latin_name table proper, never the abbreviation fallback. The fallback is a
// safety net for a future upstream addition; a typo in the 88-entry table
// would otherwise silently degrade a real label to its 3-letter code. Reads
// the vendored file relative to the crate (CARGO_MANIFEST_DIR), independent of
// the test runner's CWD.
#[test]
fn every_vendored_feature_id_has_a_latin_name() {
    let path = std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../data/raw/constellations/constellations.lines.json");
    let text =
        std::fs::read_to_string(&path).unwrap_or_else(|e| panic!("read {}: {e}", path.display()));
    let gj: GeoJson = serde_json::from_str(&text).expect("vendored file is valid GeoJSON");
    for f in &gj.features {
        assert!(
            latin_name_in_table(&f.id).is_some(),
            "feature id {:?} is missing from latin_name's table (would fall back to the \
                 abbreviation) — add it",
            f.id
        );
    }
}
