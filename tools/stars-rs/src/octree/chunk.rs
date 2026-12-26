//! Capacity-bounded, nesting chunking. From the top
//! down, a row with children whose strict descendants fit both bounds roots a chunk; its row
//! stays above (own records + blob) and every row below moves into the chunk. Passes repeat over
//! the rows left above until that top object, the index, fits too. Then, from the last pass down,
//! each host object's roots pack in leaf-key Morton order under both bounds. Ids run breadth-first
//! from the index; record ordinals follow ids.

use rustc_hash::FxHashMap;

use self::objects::{gather_rows, ChunkObject, OctreeObjects};
use crate::octree::stratify::StratifiedTree;
use crate::octree::wire::octree_format::{MAX_OWN_COUNT, NO_CHUNK_REF, OCTANTS, OCTANT_BITS};

pub mod objects;

/// A row still in the top object, or (as a host) the index itself.
const TOP: i32 = -1;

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

#[cfg(test)]
mod tests;
