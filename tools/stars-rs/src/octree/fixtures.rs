//! The committed v2 star-octree fixtures the app's byte-level tests read
//! (`tests/fixtures/star-octree/<set>/star-catalog/v2/…`), baked from seeded inputs.
//! `cargo test` re-bakes them in memory and byte-compares; `UPDATE_GOLDEN=1` rewrites them.

use std::path::Path;

use crate::format::Grid;
use crate::input::population::snap::{snap_abs_mag, snap_colour, OctreeInput};
use crate::input::seeded_input::random_octree_records;
use crate::octree::build::{build, BuildParams, PRODUCTION, STAR_CATALOG_PATH};
use crate::octree::chunk::objects::{OctreeObject, OctreeObjects};
use crate::octree::stratify::{stratify, GAIA_STRATIFY};
use crate::octree::write_catalog::{write_catalog, CatalogMeta};

/// `referenceStarCut.test.ts`'s grid, shared by every set.
const GRID: Grid = Grid {
    morton_bits_per_axis: 6,
    cell_edge_pc: 10.0,
    origin: [0.0; 3],
};

/// Bounds that nest 2000 stars packed into a 160 pc box into 6 index-rooted chunks and a chain
/// index→c→c→c, in ~73 KB (a sweep over seed, extent, magnitudes and bounds picked it).
const CHUNKED: BuildParams = BuildParams {
    chunk_capacity: 600,
    chunk_node_cap: 24,
    stratify: GAIA_STRATIFY,
};

pub(crate) type FixtureSet = (&'static str, Vec<(String, Vec<u8>)>);

pub(crate) fn fixture_sets() -> Vec<FixtureSet> {
    let tiny = OctreeInput {
        positions: vec![5.0, 5.0, 5.0, 325.0, 5.0, 5.0, 5.0, 325.0, 325.0],
        abs_mag: vec![10.0, 12.0, 4.5],
        colour: vec![0.0, 1.0, 2.5],
    };
    vec![
        ("tiny", build(&snapped(tiny), &GRID, &PRODUCTION)),
        (
            "chunked",
            build(&seeded(2000, 3, 160.0, (-2.0, 14.0)), &GRID, &CHUNKED),
        ),
        ("ref200", unchunked(&seeded(200, 7, 640.0, (-6.0, 14.0)))),
        ("ref2000", unchunked(&seeded(2000, 11, 640.0, (-6.0, 14.0)))),
    ]
}

/// Writes every set under `out/<set>/`.
pub(crate) fn write_fixtures(out: &Path) {
    for (set, files) in fixture_sets() {
        let dir = out.join(set);
        if dir.exists() {
            std::fs::remove_dir_all(&dir).expect("clear the old fixture set");
        }
        for (path, bytes) in files {
            let file = dir.join(path);
            std::fs::create_dir_all(file.parent().unwrap()).expect("create fixture dir");
            std::fs::write(file, bytes).expect("write fixture");
        }
    }
}

fn seeded(n: usize, seed: u32, extent: f64, abs_mag_range: (f64, f64)) -> OctreeInput {
    snapped(random_octree_records(n, seed, extent, abs_mag_range))
}

/// The bake's LUT snap. `js_pow` is the platform libm, and glibc (CI) and Apple's (where these
/// bake) can round 1 ulp apart; snapped magnitudes give it only 128 distinct inputs.
fn snapped(pop: OctreeInput) -> OctreeInput {
    OctreeInput {
        abs_mag: pop
            .abs_mag
            .iter()
            .map(|&m| snap_abs_mag(m as f64))
            .collect(),
        colour: pop.colour.iter().map(|&c| snap_colour(c as f64)).collect(),
        ..pop
    }
}

/// The whole stratified tree as one index with no chunks: `referenceStarCut` reads its node
/// table as stratify left it. (Huge capacities would not do: the root would still root a chunk.)
fn unchunked(pop: &OctreeInput) -> Vec<(String, Vec<u8>)> {
    let tree = stratify(
        &pop.positions,
        &pop.abs_mag,
        &pop.colour,
        &GRID,
        &GAIA_STRATIFY,
    );
    let index = OctreeObject {
        nodes: tree.nodes,
        columns: tree.columns,
    };
    let objects = OctreeObjects {
        chunk_capacity: index.records() as usize,
        chunk_node_cap: index.nodes.len(),
        index,
        chunks: Vec::new(),
    };
    let meta = CatalogMeta {
        grid: &GRID,
        stratify: &GAIA_STRATIFY,
        star_count: pop.abs_mag.len(),
    };
    write_catalog(&objects, &meta, STAR_CATALOG_PATH)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    fn files_under(dir: &Path, root: &Path, out: &mut Vec<String>) {
        for entry in std::fs::read_dir(dir).unwrap() {
            let path = entry.unwrap().path();
            if path.is_dir() {
                files_under(&path, root, out);
            } else {
                out.push(
                    path.strip_prefix(root)
                        .unwrap()
                        .to_string_lossy()
                        .into_owned(),
                );
            }
        }
    }

    #[test]
    fn fixtures_match_committed_files() {
        let committed =
            PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../tests/fixtures/star-octree");
        if std::env::var_os("UPDATE_GOLDEN").is_some() {
            write_fixtures(&committed);
            return;
        }
        for (set, files) in fixture_sets() {
            let dir = committed.join(set);
            let mut on_disk = Vec::new();
            files_under(&dir, &dir, &mut on_disk);
            on_disk.sort();
            let mut baked: Vec<String> = files.iter().map(|(p, _)| p.clone()).collect();
            baked.sort();
            assert_eq!(
                on_disk, baked,
                "{set}: file names differ (UPDATE_GOLDEN=1 rewrites)"
            );
            for (path, bytes) in &files {
                let disk = std::fs::read(dir.join(path)).unwrap();
                assert!(
                    &disk == bytes,
                    "{set}/{path} differs (UPDATE_GOLDEN=1 rewrites)"
                );
            }
        }
    }
}
