//! The pure bake core: stratify → chunk → quantise + encode. Only `main` touches the filesystem;
//! it writes the returned files in order, chunks first and the index last.

use crate::chunk::chunk;
use crate::format::Grid;
use crate::population::SnappedPopulation;
use crate::stratify::{stratify, Stratify, GAIA_STRATIFY};
use crate::write_catalog::{write_catalog, CatalogMeta};

/// `STAR_OCTREE_FAMILY.dataPrefix` (starOctreeFamily.ts) + the star catalog name (octreeCatalogs.ts).
pub(crate) const STAR_CATALOG_PATH: &str = "star-catalog/v2/stars";

pub struct BuildParams {
    /// Max records in one chunk object.
    pub chunk_capacity: usize,
    /// Max node rows in one chunk object: the pool's per-slot row stride.
    pub chunk_node_cap: usize,
    pub stratify: Stratify,
}

/// `CHUNK_CAPACITY` / `CHUNK_NODE_CAPACITY` in tools/octree/buildOctreeCatalog.ts.
pub const PRODUCTION: BuildParams = BuildParams {
    chunk_capacity: 32_768,
    chunk_node_cap: 2_048,
    stratify: GAIA_STRATIFY,
};

/// Every catalog file as `(path relative to --out, bytes)`, in write order.
pub fn build(pop: &SnappedPopulation, grid: &Grid, p: &BuildParams) -> Vec<(String, Vec<u8>)> {
    let tree = stratify(&pop.positions, &pop.abs_mag, &pop.colour, grid, &p.stratify);
    let objects = chunk(&tree, p.chunk_capacity, p.chunk_node_cap);
    let meta = CatalogMeta {
        grid,
        stratify: &p.stratify,
        star_count: pop.abs_mag.len(),
    };
    write_catalog(&objects, &meta, STAR_CATALOG_PATH)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::content_hash::content_hash8;
    use crate::seeded_input::random_octree_records;

    const GRID: Grid = Grid {
        morton_bits_per_axis: 6,
        cell_edge_pc: 10.0,
        origin: [0.0; 3],
    };
    const NESTED: BuildParams = BuildParams {
        chunk_capacity: 300,
        chunk_node_cap: 40,
        stratify: GAIA_STRATIFY,
    };

    /// `buildOctreeCatalog.test.ts`'s `nestedObjects(3)` input: chunks nest at least three deep.
    fn nested_bake() -> Vec<(String, Vec<u8>)> {
        build(
            &random_octree_records(3000, 3, 640.0, (4.0, 14.0)),
            &GRID,
            &NESTED,
        )
    }

    #[test]
    fn seeded_bake_matches_ts_digest() {
        // The TS test pins 2a8af3b2 with its grid literal keyed {bits, origin, cellEdge}; this is
        // the same bake (tsx) keyed as deriveGrid writes production headers, {bits, cellEdge, origin}.
        assert_eq!(content_hash8(&nested_bake().last().unwrap().1), "74b2a69f");
    }

    #[test]
    fn index_is_the_last_file_and_every_chunk_precedes_the_object_naming_it() {
        let files = nested_bake();
        assert_eq!(files.last().unwrap().0, "star-catalog/v2/stars.bin");
        for (at, (_, bytes)) in files.iter().enumerate() {
            let len = u32::from_le_bytes(bytes[6..10].try_into().unwrap()) as usize;
            let header: serde_json::Value = serde_json::from_slice(&bytes[10..10 + len]).unwrap();
            for r in header["chunks"].as_array().unwrap() {
                let name = format!(
                    "{}-{}.{}.bin",
                    r["level"],
                    r["morton"],
                    r["hash"].as_str().unwrap()
                );
                let child = files
                    .iter()
                    .position(|(path, _)| path.ends_with(&name))
                    .unwrap();
                assert!(child < at);
            }
        }
    }
}
