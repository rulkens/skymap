//! Tests for the capacity-bounded nesting chunker.

use super::chunk;
use super::objects::OctreeObjects;
use crate::format::Grid;
use crate::input::seeded_input::random_octree_records;
use crate::octree::stratify::{stratify, StratifiedTree, GAIA_STRATIFY};
use crate::octree::wire::encode_object::NodeRow;
use crate::octree::wire::octree_format::{MAX_OWN_COUNT, NO_CHUNK_REF};
use rustc_hash::FxHashSet;

const GRID: Grid = Grid {
    morton_bits_per_axis: 6,
    cell_edge_pc: 10.0,
    origin: [0.0; 3],
};
const CAPACITY: usize = 300;
const NODE_CAPACITY: usize = 40;

fn tree_of(n: usize, mags: (f64, f64)) -> StratifiedTree {
    let input = random_octree_records(n, 3, 640.0, mags);
    stratify(
        &input.positions,
        &input.abs_mag,
        &input.colour,
        &GRID,
        &GAIA_STRATIFY,
    )
}

/// No row brighter than M = 4 hoists to the root, so the top can shrink under 300 records.
fn fixture_tree() -> StratifiedTree {
    tree_of(3000, (4.0, 14.0))
}

fn table_of(o: &OctreeObjects, parent: Option<usize>) -> &[NodeRow] {
    parent.map_or(&o.index.nodes, |p| &o.chunks[p].object.nodes)
}

fn all_tables(o: &OctreeObjects) -> Vec<&[NodeRow]> {
    let mut t = vec![o.index.nodes.as_slice()];
    t.extend(o.chunks.iter().map(|c| c.object.nodes.as_slice()));
    t
}

#[test]
fn a_chunk_decodes_alone_and_its_roots_are_rows_of_its_parent_object() {
    let objects = chunk(&fixture_tree(), CAPACITY, NODE_CAPACITY);
    assert!(objects.chunks.len() > 3);
    for c in &objects.chunks {
        let host = table_of(&objects, c.parent);
        let roots: Vec<NodeRow> = c.roots.iter().map(|&r| host[r as usize]).collect();
        let keys: FxHashSet<(u8, u32)> =
            c.object.nodes.iter().map(|n| (n.level, n.morton)).collect();
        let root_keys: FxHashSet<(u8, u32)> = roots.iter().map(|n| (n.level, n.morton)).collect();
        let mut records = 0;
        for n in &c.object.nodes {
            let parent = (n.level + 1, n.morton >> 3);
            assert!(keys.contains(&parent) || root_keys.contains(&parent));
            let under = roots
                .iter()
                .filter(|r| r.level > n.level && n.morton >> (3 * (r.level - n.level)) == r.morton)
                .count();
            assert_eq!(under, 1);
            assert_eq!(n.first_record, records);
            records += n.records();
        }
        assert_eq!(c.object.columns.abs_mag.len(), records as usize);
        assert_eq!(c.object.columns.offset.len(), 3 * records as usize);
        let leaf_keys: Vec<u64> = roots
            .iter()
            .map(|r| (r.morton as u64) << (3 * r.level))
            .collect();
        assert!(leaf_keys.windows(2).all(|w| w[0] <= w[1]));
        assert_eq!((c.level, c.morton), (roots[0].level, roots[0].morton));
    }
    assert!(objects.chunks.iter().any(|c| c.roots.len() > 1));
}

#[test]
fn nests_until_the_top_fits_each_chunk_listed_once_ids_breadth_first() {
    let tree = fixture_tree();
    let objects = chunk(&tree, CAPACITY, NODE_CAPACITY);
    let depth = |mut id: usize| {
        let mut d = 1;
        while let Some(p) = objects.chunks[id].parent {
            id = p;
            d += 1;
        }
        d
    };
    assert!((0..objects.chunks.len()).map(depth).max().unwrap() >= 3);
    for t in all_tables(&objects) {
        assert!(t.len() <= NODE_CAPACITY);
        assert!(t.iter().map(NodeRow::records).sum::<u32>() as usize <= CAPACITY);
    }
    assert_eq!(
        objects.index.nodes.last().unwrap().level as u32,
        GRID.morton_bits_per_axis
    );

    // Every tree row lands in exactly one object.
    let row_keys: Vec<(u8, u32)> = all_tables(&objects)
        .iter()
        .flat_map(|t| t.iter().map(|n| (n.level, n.morton)))
        .collect();
    assert_eq!(row_keys.len(), tree.nodes.len());
    assert_eq!(
        row_keys.iter().collect::<FxHashSet<_>>().len(),
        tree.nodes.len()
    );

    // A row names a chunk exactly where that chunk's parent lists it as a root.
    let mut named: Vec<(u32, Option<usize>, u32)> = Vec::new();
    for (k, t) in all_tables(&objects).iter().enumerate() {
        for (row, n) in t.iter().enumerate() {
            if n.chunk_ref != NO_CHUNK_REF {
                named.push((n.chunk_ref, k.checked_sub(1), row as u32));
            }
        }
    }
    let mut listed: Vec<(u32, Option<usize>, u32)> = objects
        .chunks
        .iter()
        .enumerate()
        .flat_map(|(id, c)| c.roots.iter().map(move |&r| (id as u32, c.parent, r)))
        .collect();
    named.sort();
    listed.sort();
    assert_eq!(named, listed);

    // Breadth-first: parents non-decreasing, every parent before its children.
    let parents: Vec<i64> = objects
        .chunks
        .iter()
        .map(|c| c.parent.map_or(-1, |p| p as i64))
        .collect();
    assert!(parents.windows(2).all(|w| w[0] <= w[1]));
    assert!(parents.iter().enumerate().all(|(id, &p)| p < id as i64));

    let mut base = objects.index.records();
    for c in &objects.chunks {
        assert_eq!(c.record_base, base);
        base += c.object.records();
    }
}

#[test]
fn packing_closes_a_chunk_on_records_when_rows_never_bind() {
    let objects = chunk(&fixture_tree(), CAPACITY, usize::MAX);
    assert!(objects.chunks.iter().any(|c| c.roots.len() > 1));
    assert!(objects
        .chunks
        .iter()
        .all(|c| c.object.columns.abs_mag.len() <= CAPACITY));
}

#[test]
#[should_panic(expected = "level 0")]
fn stops_when_a_level_0_node_would_land_in_the_index() {
    let positions: Vec<f64> = (0..400)
        .flat_map(|i| [5.0 + i as f64 * 0.001, 5.0, 5.0])
        .collect();
    let tree = stratify(&positions, &[14.0; 400], &[1.0; 400], &GRID, &GAIA_STRATIFY);
    chunk(&tree, CAPACITY, NODE_CAPACITY);
}

#[test]
#[should_panic(expected = "MAX_OWN_COUNT")]
fn stops_when_a_node_owns_more_than_max_own_count() {
    let n = MAX_OWN_COUNT as usize + 1;
    let positions = vec![5.0; 3 * n];
    let tree = stratify(
        &positions,
        &vec![14.0; n],
        &vec![1.0; n],
        &GRID,
        &GAIA_STRATIFY,
    );
    chunk(&tree, 1_000_000, NODE_CAPACITY);
}

#[test]
fn a_tree_that_already_fits_bakes_as_an_index_with_no_chunks() {
    // Three stars bright enough to hoist into the root row: a one-row tree.
    let tree = tree_of(3, (-6.0, -6.0));
    assert_eq!(tree.nodes.len(), 1);
    let objects = chunk(&tree, CAPACITY, NODE_CAPACITY);
    assert!(objects.chunks.is_empty());
    assert_eq!(objects.index.nodes.len(), 1);
}

#[test]
#[should_panic(expected = "nesting STOP")]
fn stops_when_the_top_cannot_shrink_under_the_record_bound() {
    // Stars down to M = −6 hoist hundreds of records into the root row alone.
    let tree = tree_of(2000, (-6.0, 14.0));
    assert!(tree.nodes.last().unwrap().own as usize > CAPACITY);
    chunk(&tree, CAPACITY, NODE_CAPACITY);
}
