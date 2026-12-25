//! stars-rs — speed-first Rust port of the Gaia star-bin build pipeline
//! (`tools/stars/buildStars.ts` is the executable spec; the on-disk SKST
//! format in `src/data/starCatalog/starPhotometryLut.ts` is LOCKED).
//!
//! Pipeline: stream 256 Gaia CSV pages → resolve distances (photogeo → geo →
//! GCNS) → place (ra/dec/dist → heliocentric parsecs) → deredden → set-formula dedup
//! (GCNS-only supplements; Hipparcos bright patch; famous + HIP↔Gaia
//! subtraction) → quantize once into a 1024³ Morton grid → per tier, binary-
//! search the largest brightness cutoff k whose gzipped catalog fits the
//! byte budget → write `stars-{small,medium,large}.bin`.
//!
//! ── Parallelism & determinism ─────────────────────────────────────────────
//!
//! Every parallel stage is deterministic independent of thread count:
//!   - page parse: parallel map, concatenated in sorted page order;
//!   - drop counters: integer sums (order-free);
//!   - bounding box: min/max reduction (associative + commutative);
//!   - brightness ranking: rayon's *stable* par_sort (tie order = population
//!     order, same as TS TimSort);
//!   - the population-wide selection sort: unstable par_sort over unique
//!     keys (unique ⇒ one valid result);
//!   - flux merges: sequential per node in ascending-Morton child order;
//!   - the three tier searches: independent, sharing only a memoised
//!     `k → gzip size` map (pure function of k).
//!
//! Usage (every path is a flag; `npm run build-stars` fills them from the raw-data registry):
//!   stars-rs bake --gaia-pages <dir> --gcns <f> --hip <f> --hip-xmatch <f> --famous-seed <f>
//!                 --constellation-lines <f> --constellation-overrides <f> --out <dir> [--pages <n>]

mod aggregate;
mod constellations;
mod content_hash;
mod dust;
mod encode_object;
mod format;
mod js_json;
mod js_math;
mod morton;
mod octree;
mod octree_format;
mod parse;
mod population;
#[cfg(test)]
mod seeded_input;
mod stratify;
mod taper;
mod tiers;

use constellations::{
    build_artifact, bright_population, famous_dedup_ids, load_famous_seed, FamousSeed, load_overrides, parse_lines, ResolveError,
};
use population::{build_population, derive_grid, quantize_population, DEFAULT_MORTON_BITS, Population};
use rustc_hash::FxHashMap;
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Instant;
use tiers::build_tier;

struct Args {
    gaia_pages: PathBuf,
    gcns: PathBuf,
    hip: PathBuf,
    hip_xmatch: PathBuf,
    famous_seed: PathBuf,
    constellation_lines: PathBuf,
    constellation_overrides: PathBuf,
    /// Output root; also where the dust bricks are read from (`manifest.json`).
    out_dir: PathBuf,
    max_pages: Option<usize>,
}

/// Exit 2 with a message: the launcher's contract for a bad command line.
fn usage_error(msg: String) -> ! {
    eprintln!("stars-rs: {msg}");
    std::process::exit(2);
}

fn parse_args() -> Args {
    let argv: Vec<String> = std::env::args().skip(1).collect();
    if argv.first().map(String::as_str) != Some("bake") {
        usage_error("usage: stars-rs bake --gaia-pages <dir> --gcns <file> --hip <file> --hip-xmatch <file> --famous-seed <file> --constellation-lines <file> --constellation-overrides <file> --out <dir> [--pages <n>]".into());
    }
    let mut paths: FxHashMap<&str, PathBuf> = FxHashMap::default();
    let mut max_pages = None;
    let mut i = 1;
    while i < argv.len() {
        let flag = argv[i].as_str();
        let value = argv.get(i + 1).unwrap_or_else(|| usage_error(format!("missing value for {flag}")));
        match flag {
            "--pages" => {
                max_pages = Some(value.parse().unwrap_or_else(|_| usage_error(format!("--pages needs a number, got {value}"))))
            }
            "--gaia-pages" | "--gcns" | "--hip" | "--hip-xmatch" | "--famous-seed"
            | "--constellation-lines" | "--constellation-overrides" | "--out" => {
                paths.insert(flag, PathBuf::from(value));
            }
            other => usage_error(format!("unknown flag {other}")),
        }
        i += 2;
    }
    let mut take = |flag: &str| {
        paths.remove(flag).unwrap_or_else(|| usage_error(format!("missing required flag {flag}")))
    };
    Args {
        gaia_pages: take("--gaia-pages"),
        gcns: take("--gcns"),
        hip: take("--hip"),
        hip_xmatch: take("--hip-xmatch"),
        famous_seed: take("--famous-seed"),
        constellation_lines: take("--constellation-lines"),
        constellation_overrides: take("--constellation-overrides"),
        out_dir: take("--out"),
        max_pages,
    }
}

fn main() {
    let args = parse_args();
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

    // The dust bricks come from `--out`, so this runs after `build-dust-bricks`, as the TS build.
    eprintln!("reading the dust bricks…");
    let dust = dust::read_dust_bricks(&args.out_dir, dust::EDENHOFER_DUST_ID);

    // ── Population: resolve + place + deredden + set formula + clamps ─────
    eprintln!("building population (resolve + dedup)…");
    let tau_v = |eq_pc| dust::dust_column_tau(&dust, dust::eq_to_gal(eq_pc));
    let famous = load_famous_seed(&args.famous_seed);
    let (famous_gaia, famous_hip) = famous_dedup_ids(&famous);
    let pop = build_population(&gaia, &gcns, &hip_rows, hip_skipped, &hip_xmatch, &famous_gaia, &famous_hip, &tau_v);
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
    emit_constellations(&args, &famous, &pop, t0.elapsed().as_secs_f64());

    // ── Quantize once; sort once ──────────────────────────────────────────
    let grid = derive_grid(&pop.stars, DEFAULT_MORTON_BITS);
    eprintln!(
        "grid: origin ({:.3}, {:.3}, {:.3}) pc, cellEdge {:.6} pc, {} bits/axis",
        grid.origin[0], grid.origin[1], grid.origin[2], grid.cell_edge_pc, grid.morton_bits_per_axis
    );
    let q = quantize_population(&pop.stars, grid);
    drop(pop);
    eprintln!(
        "quantized: {} stars ({} supplement, {} main)  [{:.1}s]",
        q.sorted.len(),
        q.supplement_count,
        q.main_app_mags.len(),
        t0.elapsed().as_secs_f64()
    );

    // ── Tiers: three parallel binary searches over a shared probe cache ───
    let cache: Mutex<FxHashMap<u32, u64>> = Mutex::new(FxHashMap::default());
    let mut results: Vec<Option<tiers::TierResult>> = (0..3).map(|_| None).collect();
    rayon::scope(|s| {
        for (i, slot) in results.iter_mut().enumerate() {
            let q = &q;
            let cache = &cache;
            s.spawn(move |_| {
                *slot = Some(build_tier(q, i, cache));
            });
        }
    });

    let star_out_dir = args.out_dir.join(format!("star-catalog/v{}", format::VERSION));
    std::fs::create_dir_all(&star_out_dir).expect("create out dir");
    let mut any_over_budget = false;
    // Still the v1 SKST write path: no chunks, `indexBytes` is the three tier files' total size.
    let mut files: Vec<String> = vec!["constellations.json".into()];
    let mut index_bytes = 0usize;
    for r in results.into_iter().flatten() {
        let path = star_out_dir.join(format!("stars-{}.bin", r.tier));
        std::fs::write(&path, &r.encoded).expect("write bin");
        let g_cut = r
            .g_cut_mag
            .map(|g| format!("G<={g:.2}"))
            .unwrap_or_else(|| "supplement-only".into());
        eprintln!(
            "stars-{}: {} stars (k={}), {}, {} nodes, raw {} B -> gzip {} B (budget {} B){}",
            r.tier,
            r.star_count,
            r.k,
            g_cut,
            r.node_count,
            r.raw_bytes,
            r.compressed_bytes,
            r.budget_bytes,
            if r.over_budget { "  OVER BUDGET" } else { "" }
        );
        eprintln!("  wrote {}", path.display());
        any_over_budget |= r.over_budget;
        index_bytes += r.encoded.len();
        files.push(format!("star-catalog/v{}/stars-{}.bin", format::VERSION, r.tier));
    }
    eprintln!("build complete in {:.1}s", t0.elapsed().as_secs_f64());

    // Codec-ratio STOP gate, replicated from the TS CLI: never silently ship
    // an over-budget bin.
    if any_over_budget {
        eprintln!(
            "\nSTOP: one or more tiers overshoot their transfer budget by >20% under gzip — \
             the deferred codec-ratio gate. Escalating the codec is user-gated; report this."
        );
        std::process::exit(1);
    }

    // stdout carries exactly this one line; the launcher and CI parse it. Hand-assembled
    // because serde_json's map would sort the keys, and the contract fixes their order.
    let files_json = serde_json::to_string(&files).expect("serialize file list");
    println!(
        "{{\"stars\":{},\"chunks\":0,\"indexBytes\":{index_bytes},\"files\":{files_json}}}",
        q.sorted.len()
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

    let segments: usize = artifact.constellations.iter().map(|c| c.segments.len()).sum();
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
