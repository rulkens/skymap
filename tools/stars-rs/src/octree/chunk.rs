//! Capacity-bounded, nesting chunking. From the top
//! down, a row with children whose strict descendants fit both bounds roots a chunk; its row
//! stays above (own records + blob) and every row below moves into the chunk. Passes repeat over
//! the rows left above until that top object, the index, fits too. Then, from the last pass down,
//! each host object's roots pack in leaf-key Morton order under both bounds. Ids run breadth-first
//! from the index; record ordinals follow ids.

use rustc_hash::FxHashMap;

use crate::octree::stratify::{StarColumns, StratifiedTree};
use crate::octree::wire::encode_object::NodeRow;
use crate::octree::wire::octree_format::{MAX_OWN_COUNT, NO_CHUNK_REF, OCTANTS, OCTANT_BITS};

/// A row still in the top object, or (as a host) the index itself.
const TOP: i32 = -1;

/// Rows and their records, `first_record` local to the object.
pub(crate) struct OctreeObject {
    pub nodes: Vec<NodeRow>,
    pub columns: StarColumns,
}

impl OctreeObject {
    pub(crate) fn records(&self) -> u32 {
        self.nodes.iter().map(NodeRow::records).sum()
    }
}

pub(crate) struct ChunkObject {
    /// The first root's level and Morton key, which name the file.
    pub level: u8,
    pub morton: u32,
    /// Id of the chunk whose rows hold this chunk's roots; `None` when the index holds them.
    pub parent: Option<usize>,
    /// The parent object's rows that root this chunk, in Morton order.
    pub roots: Vec<u32>,
    /// Catalog-global ordinal of its first record.
    pub record_base: u32,
    pub object: OctreeObject,
}

pub(crate) struct OctreeObjects {
    pub index: OctreeObject,
    pub chunk_capacity: usize,
    pub chunk_node_cap: usize,
    /// Indexed by chunk id.
    pub chunks: Vec<ChunkObject>,
}

pub(crate) fn chunk(tree: &StratifiedTree, capacity: usize, node_capacity: usize) -> OctreeObjects {
    let nodes = &tree.nodes;
    let child_index = &tree.child_index;
    let count = nodes.len();
    let records_of = |i: usize| nodes[i].records() as usize;
    let children = |i: usize| {
        child_index[i * OCTANTS..(i + 1) * OCTANTS]
            .iter()
            .filter(|&&c| c >= 0)
            .map(|&c| c as usize)
    };
    for n in nodes {
        assert!(
            n.own <= MAX_OWN_COUNT,
            "dense-cell STOP: level {} node {} owns {} records > MAX_OWN_COUNT {MAX_OWN_COUNT}",
            n.level,
            n.morton,
            n.own
        );
    }

    // Per row: the root it moved under (TOP while above every root). Per root: the pass that
    // found it and its subtree's rows and records then, which are its chunk's share.
    let mut moved_under = vec![TOP; count];
    let mut root_pass = vec![0u32; count];
    let mut sub_rows = vec![0usize; count];
    let mut sub_records = vec![0usize; count];
    let mut below = vec![0usize; count];
    let mut below_rows = vec![0usize; count];
    let mut owner = vec![TOP; count];
    let mut passes = 0;
    loop {
        passes += 1;
        below.fill(0);
        below_rows.fill(0);
        // Rows sort by level, so ascending visits children first, descending parents first.
        for i in 0..count {
            if moved_under[i] != TOP {
                continue;
            }
            for c in children(i).filter(|&c| moved_under[c] == TOP) {
                below[i] += records_of(c) + below[c];
                below_rows[i] += 1 + below_rows[c];
            }
        }
        owner.fill(TOP);
        let mut found = 0;
        for i in (0..count).rev() {
            if moved_under[i] != TOP {
                continue;
            }
            let mut child_owner = owner[i];
            let fits = below[i] <= capacity && below_rows[i] <= node_capacity;
            if child_owner == TOP && below_rows[i] > 0 && fits {
                root_pass[i] = passes;
                sub_rows[i] = below_rows[i];
                sub_records[i] = below[i];
                child_owner = i as i32;
                found += 1;
            }
            for c in children(i).filter(|&c| moved_under[c] == TOP) {
                assert!(
                    !(child_owner == TOP && nodes[c].level == 0),
                    "dense-cell STOP: level 0 node {} would land in the index; its parent (level {} \
                     node {}) holds {} records / {} rows below it, over chunkCapacity {capacity} or \
                     nodeCapacity {node_capacity}",
                    nodes[c].morton,
                    nodes[i].level,
                    nodes[i].morton,
                    below[i],
                    below_rows[i]
                );
                owner[c] = child_owner;
            }
        }
        let (mut top_rows, mut top_records) = (0, 0);
        for i in 0..count {
            if moved_under[i] != TOP {
                continue;
            }
            if owner[i] != TOP {
                moved_under[i] = owner[i];
            } else {
                top_rows += 1;
                top_records += records_of(i);
            }
        }
        let over = top_rows > node_capacity || top_records > capacity;
        assert!(
            found > 0 || !over,
            "nesting STOP: the top object holds {top_rows} rows / {top_records} records, over \
             nodeCapacity {node_capacity} or chunkCapacity {capacity}, and no row's subtree in it fits"
        );
        if !over {
            break;
        }
    }

    // From the last pass down, every root's host object is already built: pack each host's roots.
    // A box's leaf-cell Morton key orders disjoint subtrees depth-first, so a run of roots is a
    // run of neighbouring space.
    let leaf_key = |i: usize| (nodes[i].morton as u64) << (OCTANT_BITS * nodes[i].level as u32);
    let mut chunk_of_root = vec![TOP; count];
    let mut built: Vec<(i32, Vec<usize>)> = Vec::new();
    for pass in (1..=passes).rev() {
        // Hosts in first-seen order (fixed: it decides chunk ids, which are in the shipped hashes).
        let mut groups: Vec<(i32, Vec<usize>)> = Vec::new();
        let mut group_of: FxHashMap<i32, usize> = FxHashMap::default();
        for i in (0..count).filter(|&i| root_pass[i] == pass) {
            let host = match moved_under[i] {
                TOP => TOP,
                root => chunk_of_root[root as usize],
            };
            let g = *group_of.entry(host).or_insert_with(|| {
                groups.push((host, Vec::new()));
                groups.len() - 1
            });
            groups[g].1.push(i);
        }
        for (host, mut roots) in groups {
            roots.sort_by_key(|&r| leaf_key(r));
            let (mut rows, mut records) = (0, 0);
            let mut open = false;
            for r in roots {
                if !open
                    || rows + sub_rows[r] > node_capacity
                    || records + sub_records[r] > capacity
                {
                    built.push((host, Vec::new()));
                    open = true;
                    rows = 0;
                    records = 0;
                }
                rows += sub_rows[r];
                records += sub_records[r];
                chunk_of_root[r] = (built.len() - 1) as i32;
                built.last_mut().unwrap().1.push(r);
            }
        }
    }

    // Ids breadth-first from the index, each host's chunks in Morton order of their first root.
    let mut kids_of: FxHashMap<i32, Vec<usize>> = FxHashMap::default();
    for (b, (host, _)) in built.iter().enumerate() {
        kids_of.entry(*host).or_default().push(b);
    }
    let mut id_of = vec![0u32; built.len()];
    let mut by_id: Vec<usize> = Vec::with_capacity(built.len());
    let mut queue = vec![TOP];
    while !queue.is_empty() {
        let mut next = Vec::new();
        for host in queue {
            let mut kids = kids_of.remove(&host).unwrap_or_default();
            kids.sort_by_key(|&b| leaf_key(built[b].1[0]));
            for b in kids {
                id_of[b] = by_id.len() as u32;
                by_id.push(b);
                next.push(b as i32);
            }
        }
        queue = next;
    }

    let mut rows_of: Vec<Vec<usize>> = vec![Vec::new(); built.len()];
    let mut index_rows: Vec<usize> = Vec::new();
    let mut local_row = vec![0u32; count];
    for i in 0..count {
        let rows = match moved_under[i] {
            TOP => &mut index_rows,
            root => &mut rows_of[chunk_of_root[root as usize] as usize],
        };
        local_row[i] = rows.len() as u32;
        rows.push(i);
    }
    let chunk_ref_of = |row: usize| match chunk_of_root[row] {
        TOP => NO_CHUNK_REF,
        b => id_of[b as usize],
    };

    let index = gather_rows(tree, &index_rows, chunk_ref_of);
    let mut record_base = index.records();
    let chunks = by_id
        .iter()
        .map(|&b| {
            let (host, roots) = &built[b];
            let object = gather_rows(tree, &rows_of[b], chunk_ref_of);
            let chunk = ChunkObject {
                level: nodes[roots[0]].level,
                morton: nodes[roots[0]].morton,
                parent: (*host != TOP).then(|| id_of[*host as usize] as usize),
                roots: roots.iter().map(|&r| local_row[r]).collect(),
                record_base,
                object,
            };
            record_base += chunk.object.records();
            chunk
        })
        .collect();
    OctreeObjects {
        index,
        chunk_capacity: capacity,
        chunk_node_cap: node_capacity,
        chunks,
    }
}

/// Copies `rows` (ascending) and their records into a fresh object, `first_record` from 0.
fn gather_rows(
    tree: &StratifiedTree,
    rows: &[usize],
    chunk_ref_of: impl Fn(usize) -> u32,
) -> OctreeObject {
    let mut nodes = Vec::with_capacity(rows.len());
    let mut columns = StarColumns {
        offset: Vec::new(),
        abs_mag: Vec::new(),
        colour: Vec::new(),
    };
    for &row in rows {
        let src = tree.nodes[row];
        nodes.push(NodeRow {
            first_record: columns.abs_mag.len() as u32,
            chunk_ref: chunk_ref_of(row),
            ..src
        });
        let (from, to) = (
            src.first_record as usize,
            (src.first_record + src.records()) as usize,
        );
        columns
            .offset
            .extend_from_slice(&tree.columns.offset[3 * from..3 * to]);
        columns
            .abs_mag
            .extend_from_slice(&tree.columns.abs_mag[from..to]);
        columns
            .colour
            .extend_from_slice(&tree.columns.colour[from..to]);
    }
    OctreeObject { nodes, columns }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::format::Grid;
    use crate::input::seeded_input::random_octree_records;
    use crate::octree::stratify::{stratify, GAIA_STRATIFY};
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
            let root_keys: FxHashSet<(u8, u32)> =
                roots.iter().map(|n| (n.level, n.morton)).collect();
            let mut records = 0;
            for n in &c.object.nodes {
                let parent = (n.level + 1, n.morton >> 3);
                assert!(keys.contains(&parent) || root_keys.contains(&parent));
                let under = roots
                    .iter()
                    .filter(|r| {
                        r.level > n.level && n.morton >> (3 * (r.level - n.level)) == r.morton
                    })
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
}
