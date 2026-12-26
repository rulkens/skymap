//! The bake pipeline: parse (Gaia pages, GCNS, Hipparcos-2) → population (distance, deredden,
//! set-formula dedup, distance cap) → constellations → grid → LUT snap → the v2 octree (`build`:
//! stratify, chunk, quantise, encode) → write under `--out`, chunks first and the index last.
//! Every parallel stage is deterministic whatever the thread count (ordered flattens, integer
//! sums, min/max reductions, sorts over unique keys).

use crate::cli::Args;
use crate::constellations::artifact::{bright_population, build_artifact};
use crate::constellations::lines::parse_lines;
use crate::constellations::resolve::ResolveError;
use crate::constellations::seeds::{
    famous_dedup_ids, load_famous_seed, load_overrides, FamousSeed,
};
use crate::input::population::assemble::{build_population, PopulationInputs};
use crate::input::population::grid::{derive_grid, DEFAULT_MORTON_BITS};
use crate::input::population::snap::snap_population;
use crate::input::population::Population;
use crate::input::{dust, parse};
use crate::octree::build::{build, PRODUCTION};
use std::time::Instant;

pub fn run(args: &Args) {
    let t0 = Instant::now();

    // ── Parse (supplements first — the Gaia pass joins against them) ──────
    eprintln!("parsing GCNS + Hipparcos-2 + cross-match…");
    let gcns = parse::parse_gcns(&args.gcns);
    let (hip_rows, hip_skipped) = parse::parse_hipparcos2(&args.hip);
    let hip_xmatch = parse::parse_hip_xmatch(&args.hip_xmatch);
    eprintln!(
        "  {} GCNS rows; {} Hipparcos rows (skipped {}); {} HIP→source_id pairs  [{:.1}s]",
        gcns.len(),
        hip_rows.len(),
        hip_skipped,
        hip_xmatch.len(),
        t0.elapsed().as_secs_f64()
    );

    eprintln!("streaming Gaia main catalog…");
    let gaia = parse::parse_gaia_pages(&args.gaia_pages, args.max_pages);
    eprintln!(
        "  {} Gaia main-catalog rows  [{:.1}s]",
        gaia.len(),
        t0.elapsed().as_secs_f64()
    );

    // The dust bricks come from `--out`, so this runs after `build-dust-bricks`.
    eprintln!("reading the dust bricks…");
    let dust = dust::read_dust_bricks(&args.out_dir, dust::EDENHOFER_DUST_ID);

    // ── Population: resolve + place + deredden + set formula + clamps ─────
    eprintln!("building population (resolve + dedup)…");
    let tau_v = |eq_pc| dust::dust_column_tau(&dust, dust::eq_to_gal(eq_pc));
    let famous = load_famous_seed(&args.famous_seed);
    let (famous_gaia, famous_hip) = famous_dedup_ids(&famous);
    let pop = build_population(
        PopulationInputs {
            gaia: &gaia,
            gcns: &gcns,
            hip_rows: &hip_rows,
            hip_skipped,
            hip_to_source_id: &hip_xmatch,
            famous_gaia: &famous_gaia,
            famous_hip: &famous_hip,
        },
        &tau_v,
    );
    drop(dust);
    drop(gaia);
    eprintln!(
        "population ({} stars): drops noBailerJones {}, hipNonPositivePlx {}, \
         famousSubtracted {}, hipGaiaSubtracted {}, positionalGapSubtracted {}, \
         farDistance {}, noPhotometry {}; \
         clamps absMag {}, colorIdx {}  [{:.1}s]",
        pop.stars.len(),
        pop.drops.no_bailer_jones,
        pop.drops.hip_non_positive_plx,
        pop.drops.famous_subtracted,
        pop.drops.hip_gaia_subtracted,
        pop.drops.positional_gap_subtracted,
        pop.drops.far_distance,
        pop.drops.no_photometry,
        pop.clamps.abs_mag,
        pop.clamps.color_idx,
        t0.elapsed().as_secs_f64()
    );

    // ── Constellation overlay artifact ────────────────────────────────────
    // Runs here, while `pop` (stars + id sidecar) is still alive — the resolver
    // maps each stick-figure vertex back to a real star through those ids, so it
    // must precede the `drop(pop)` below. Writes constellations.json under `--out`.
    emit_constellations(args, &famous, &pop, t0.elapsed().as_secs_f64());

    // ── Grid, LUT snap, then the v2 octree ────────────────────────────────
    let grid = derive_grid(&pop.stars, DEFAULT_MORTON_BITS);
    eprintln!(
        "grid: origin ({:.3}, {:.3}, {:.3}) pc, cellEdge {:.6} pc, {} bits/axis",
        grid.origin[0],
        grid.origin[1],
        grid.origin[2],
        grid.cell_edge_pc,
        grid.morton_bits_per_axis
    );
    let snapped = snap_population(&pop.stars, &grid);
    drop(pop);
    let catalog = build(&snapped, &grid, &PRODUCTION);
    eprintln!(
        "built {} octree objects  [{:.1}s]",
        catalog.len(),
        t0.elapsed().as_secs_f64()
    );

    // In `build`'s order, chunks first and the index last, so an interrupted bake never leaves an
    // index naming a chunk that is not on disk.
    let mut files: Vec<String> = vec!["constellations.json".into()];
    for (path, bytes) in &catalog {
        let out = args.out_dir.join(path);
        std::fs::create_dir_all(out.parent().expect("a catalog path has a parent"))
            .expect("create out dir");
        std::fs::write(&out, bytes).expect("write octree object");
        files.push(path.clone());
    }
    let index_bytes = catalog
        .last()
        .expect("build always returns the index")
        .1
        .len();
    eprintln!(
        "wrote {} chunks + the index ({index_bytes} B) under {}; build complete in {:.1}s",
        catalog.len() - 1,
        args.out_dir.display(),
        t0.elapsed().as_secs_f64()
    );

    // stdout carries exactly this one line; the contract is one JSON line. Hand-assembled
    // because serde_json's map would sort the keys, and the contract fixes their order.
    let files_json = serde_json::to_string(&files).expect("serialize file list");
    println!(
        "{{\"stars\":{},\"chunks\":{},\"indexBytes\":{index_bytes},\"files\":{files_json}}}",
        snapped.abs_mag.len(),
        catalog.len() - 1
    );
}

/// Resolve every constellation stick-figure vertex to a real star and write
/// `public/data/constellations.json`. An unresolvable vertex is a hard build
/// failure (spec-mandated) — never a silently dropped line. `build_artifact`
/// collects every unresolvable vertex across the whole run rather than
/// stopping at the first, so curating the override seed is one build per
/// batch of misses instead of one build per miss.
fn emit_constellations(args: &Args, famous: &FamousSeed, pop: &Population, elapsed: f64) {
    let lines = parse_lines(&args.constellation_lines);
    let overrides = load_overrides(&args.constellation_overrides);
    // Scan only the naked-eye stars — the resolver never matches fainter ones.
    let bright = bright_population(pop);

    let (artifact, usage) = match build_artifact(&lines, famous, &bright, &overrides) {
        Ok(a) => a,
        Err(errors) => {
            for e in &errors {
                let ResolveError::Unresolvable {
                    constellation,
                    vertex_index,
                    ra_deg,
                    dec_deg,
                    nearest_miss_arcmin,
                } = e;
                eprintln!(
                    "\nSTOP: constellation vertex has no star to anchor to.\n  \
                     constellation: {constellation}\n  vertex index:  {vertex_index}\n  \
                     sky position:  ra {ra_deg:.4}°, dec {dec_deg:.4}°\n  \
                     nearest miss:  {nearest_miss_arcmin:.2}′\n\
                     Add an override (HIP id or explicit position) for this vertex to \
                     data/seeds/constellation_overrides.seed.json and rebuild."
                );
            }
            eprintln!(
                "\n{} unresolvable vertex(es) total — see \
                 data/seeds/constellation_overrides.seed.json.",
                errors.len()
            );
            std::process::exit(1);
        }
    };

    std::fs::create_dir_all(&args.out_dir).expect("create out dir");
    let out = args.out_dir.join("constellations.json");
    let json = serde_json::to_string(&artifact).expect("serialize constellations artifact");
    std::fs::write(&out, json).expect("write constellations.json");

    let segments: usize = artifact
        .constellations
        .iter()
        .map(|c| c.segments.len())
        .sum();
    eprintln!(
        "constellations: {} figures, {} segments (overrides {}/{} used, bright pop {})  [{:.1}s]",
        artifact.constellations.len(),
        segments,
        usage.used_count(),
        usage.total(),
        bright.stars.len(),
        elapsed
    );
    // An override earns its place only while the population still lacks a star at
    // its vertex; Gaia coverage improving can quietly retire one. Name each
    // unused entry so it can be pruned, same spirit as the drop/clamp counters —
    // not a failure, a curation signal.
    for i in usage.unused_indices() {
        let ov = &overrides.overrides[i];
        eprintln!(
            "  WARNING: unused override — {} vertex at ra {:.4}°, dec {:.4}° resolved \
             without it; prune it from data/seeds/constellation_overrides.seed.json.",
            ov.constellation, ov.ra, ov.dec
        );
    }
    eprintln!("  wrote {}", out.display());
}
