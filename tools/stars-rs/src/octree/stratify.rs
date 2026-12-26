//! Brightness stratification — port of the retired TS `stratifyOctree.ts` and `levelForMagnitude.ts` (git history).
//! A record lives at the level its magnitude earns, in the node whose box holds it; every
//! ancestor up to the root is a row; a row with children carries one blob record standing for
//! all its strict descendants (`aggregate.rs`). Rows sort by (level, morton), the root last;
//! records follow row order, each row's own records (ties by input index) then its blob.

use rayon::prelude::*;

use crate::format::Grid;
use crate::js::math::{js_log2, js_pow, js_round};
use crate::octree::aggregate::{Record, SubtreeSums};
use crate::octree::morton::{morton_decode3, morton_encode3};
use crate::octree::wire::encode_object::NodeRow;
use crate::octree::wire::octree_format::{
    LEVEL_KEY_STRIDE, MAX_GRID_BITS, NO_CHUNK_REF, OCTANTS, OCTANT_BITS,
};

/// Brightness stratification knobs (`OctreeStratify`); the index header carries them.
pub(crate) struct Stratify {
    /// The cut's refine threshold (box edge over distance).
    pub thr: f64,
    /// Absolute magnitude that resolves at `ref_unit`.
    pub m_lim: f64,
    /// Reference distance, pc.
    pub ref_unit: f64,
}

/// The production star stratification; `thr` must equal the app's `refineThreshold`.
pub(crate) const GAIA_STRATIFY: Stratify = Stratify {
    thr: 0.16,
    m_lim: 10.0,
    ref_unit: 10.0,
};

/// Record columns in schema order (`STAR_COLUMN_SCHEMA`), one value per record, `offset` three.
pub(crate) struct StarColumns {
    pub offset: Vec<f32>,
    pub abs_mag: Vec<f32>,
    pub colour: Vec<f32>,
}

impl StarColumns {
    fn put(&mut self, at: usize, r: Record) {
        self.offset[3 * at..3 * at + 3].copy_from_slice(&r.offset);
        self.abs_mag[at] = r.abs_mag;
        self.colour[at] = r.colour;
    }
}

/// The catalog-wide tree chunking splits up (`StratifiedOctree`).
pub(crate) struct StratifiedTree {
    /// `first_record` catalog-global, `chunk_ref` all `NO_CHUNK_REF`.
    pub nodes: Vec<NodeRow>,
    /// 8 per row, by octant: the child's row, −1 where absent.
    pub child_index: Vec<i32>,
    pub columns: StarColumns,
}

/// The level a record's brightness earns: a level-L box refines inside `cellEdge·2^L / thr`;
/// equal to `d_res(M) = refUnit·10^((mLim − M)/5)` it gives `L = log2(d_res·thr / cellEdge)`.
pub(crate) fn level_for_magnitude(abs_mag: f64, s: &Stratify, grid: &Grid) -> u32 {
    let d_res = s.ref_unit * js_pow(10.0, (s.m_lim - abs_mag) / 5.0);
    let level = js_round(js_log2((d_res * s.thr) / grid.cell_edge_pc));
    level.max(0.0).min(grid.morton_bits_per_axis as f64) as u32
}

/// `positions` are 3·n, relative to `grid.origin`; `abs_mag` and `colour` are the LUT-snapped f32s.
pub(crate) fn stratify(
    positions: &[f64],
    abs_mag: &[f32],
    colour: &[f32],
    grid: &Grid,
    s: &Stratify,
) -> StratifiedTree {
    let bits = grid.morton_bits_per_axis;
    assert!(
        bits <= MAX_GRID_BITS,
        "grid bits {bits} exceeds {MAX_GRID_BITS}: Morton keys must fit 30 bits"
    );
    let n = abs_mag.len();
    assert!(
        positions.len() == 3 * n && colour.len() == n,
        "stratify inputs disagree on length"
    );
    let max_cell = ((1u32 << bits) - 1) as f64;
    let cell = |p: f64| (p / grid.cell_edge_pc).floor().max(0.0).min(max_cell) as u32;

    let keys: Vec<u64> = (0..n)
        .into_par_iter()
        .map(|r| {
            let level = level_for_magnitude(abs_mag[r] as f64, s, grid);
            let p = &positions[3 * r..3 * r + 3];
            let morton = morton_encode3(cell(p[0]), cell(p[1]), cell(p[2]));
            level as u64 * LEVEL_KEY_STRIDE + (morton >> (OCTANT_BITS * level)) as u64
        })
        .collect();
    let mut order: Vec<u32> = (0..n as u32).collect();
    order.par_sort_unstable_by_key(|&r| (keys[r as usize], r));

    let mut owners: Vec<Vec<u32>> = vec![Vec::new(); bits as usize + 1];
    for q in 0..n {
        let k = keys[order[q] as usize];
        if q == 0 || k != keys[order[q - 1] as usize] {
            owners[(k / LEVEL_KEY_STRIDE) as usize].push((k % LEVEL_KEY_STRIDE) as u32);
        }
    }

    // Each level's rows: its owners plus the parents of the level below, sorted and unique.
    let mut level_nodes: Vec<Vec<u32>> = Vec::with_capacity(owners.len());
    for own in owners {
        let mut merged = own;
        if let Some(below) = level_nodes.last() {
            merged.extend(below.iter().map(|m| m >> OCTANT_BITS));
        }
        merged.sort_unstable();
        merged.dedup();
        level_nodes.push(merged);
    }
    let mut level_start = vec![0usize];
    for rows in &level_nodes {
        level_start.push(level_start.last().unwrap() + rows.len());
    }
    let count = *level_start.last().unwrap();
    let mut nodes: Vec<NodeRow> = Vec::with_capacity(count);
    for (l, rows) in level_nodes.iter().enumerate() {
        nodes.extend(rows.iter().map(|&morton| NodeRow {
            morton,
            level: l as u8,
            child_mask: 0,
            first_record: 0,
            own: 0,
            blob: 0,
            chunk_ref: NO_CHUNK_REF,
        }));
    }

    let mut child_index = vec![-1i32; count * OCTANTS];
    let mut blobs = 0;
    for l in 1..level_nodes.len() {
        let parents = &level_nodes[l];
        let mut p = 0;
        for (j, &child) in level_nodes[l - 1].iter().enumerate() {
            while parents[p] != child >> OCTANT_BITS {
                p += 1;
            }
            let row = level_start[l] + p;
            let octant = (child as usize) & (OCTANTS - 1);
            if nodes[row].child_mask == 0 {
                blobs += 1;
            }
            nodes[row].child_mask |= 1 << octant;
            child_index[row * OCTANTS + octant] = (level_start[l - 1] + j) as i32;
        }
    }

    let records = n + blobs;
    let mut columns = StarColumns {
        offset: vec![0.0; 3 * records],
        abs_mag: vec![0.0; records],
        colour: vec![0.0; records],
    };
    let mut sums = vec![SubtreeSums::default(); count];
    let (mut q, mut rec) = (0, 0);
    for i in 0..count {
        let NodeRow {
            morton,
            level,
            child_mask,
            ..
        } = nodes[i];
        let edge = grid.cell_edge_pc * (1u32 << level) as f64;
        let box_min = morton_decode3(morton).map(|c| c as f64 * edge);
        let key = level as u64 * LEVEL_KEY_STRIDE + morton as u64;
        let mut own = 0;
        while q + own < n && keys[order[q + own] as usize] == key {
            own += 1;
        }
        nodes[i].first_record = rec as u32;
        nodes[i].own = own as u32;

        // Children first: until the own records land, the row's totals ARE the blob's.
        let mut row = SubtreeSums::default();
        if child_mask != 0 {
            for &c in &child_index[i * OCTANTS..(i + 1) * OCTANTS] {
                if c >= 0 {
                    row.add_child(&sums[c as usize]);
                }
            }
            columns.put(rec + own, row.blob(box_min, edge));
            nodes[i].blob = row.count;
        }
        for &r in &order[q..q + own] {
            let r = r as usize;
            let position = [positions[3 * r], positions[3 * r + 1], positions[3 * r + 2]];
            columns.put(
                rec,
                row.add_own(position, abs_mag[r], colour[r], box_min, edge),
            );
            rec += 1;
        }
        sums[i] = row;
        q += own;
        if child_mask != 0 {
            rec += 1;
        }
    }
    StratifiedTree {
        nodes,
        child_index,
        columns,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::input::seeded_input::random_octree_records;
    use crate::octree::aggregate::flux_from_abs_mag;

    const GAIA_LIKE_GRID: Grid = Grid {
        morton_bits_per_axis: 10,
        cell_edge_pc: 23.4,
        origin: [0.0; 3],
    };
    const SMALL_GRID: Grid = Grid {
        morton_bits_per_axis: 6,
        cell_edge_pc: 10.0,
        origin: [0.0; 3],
    };

    fn seeded_tree(seed: u32) -> StratifiedTree {
        let input = random_octree_records(200, seed, 640.0, (-6.0, 14.0));
        stratify(
            &input.positions,
            &input.abs_mag,
            &input.colour,
            &SMALL_GRID,
            &GAIA_STRATIFY,
        )
    }

    #[test]
    fn a_record_lives_at_the_level_its_magnitude_earns() {
        // Cells (pc / 23.4, floored): (100, 200, 300) → (4, 8, 12); (50, 60, 70) → (2, 2, 2);
        // (1000, 2000, 3000) → (42, 85, 128), which is (1, 2, 4) at level 5.
        let cases: [([f64; 3], f32, u8, [u32; 3]); 4] = [
            ([100.0, 200.0, 300.0], 10.0, 0, [4, 8, 12]),
            ([50.0, 60.0, 70.0], 12.0, 0, [2, 2, 2]),
            ([100.0, 200.0, 300.0], 1.0, 2, [1, 2, 3]),
            ([1000.0, 2000.0, 3000.0], -3.0, 5, [1, 2, 4]),
        ];
        let positions: Vec<f64> = cases.iter().flat_map(|c| c.0).collect();
        let mags: Vec<f32> = cases.iter().map(|c| c.1).collect();
        let tree = stratify(
            &positions,
            &mags,
            &[1.0; 4],
            &GAIA_LIKE_GRID,
            &GAIA_STRATIFY,
        );
        for (_, mag, level, cell) in cases {
            let record = tree.columns.abs_mag.iter().position(|&m| m == mag).unwrap() as u32;
            let row = tree
                .nodes
                .iter()
                .find(|n| record >= n.first_record && record < n.first_record + n.own)
                .expect("an own record has a row");
            assert_eq!(row.level, level);
            assert_eq!(row.morton, morton_encode3(cell[0], cell[1], cell[2]));
        }
    }

    #[test]
    fn own_plus_blob_flux_equals_subtree_flux_at_every_node() {
        let tree = seeded_tree(7);
        let mags = &tree.columns.abs_mag;
        let mut blobs_checked = 0;
        for (i, node) in tree.nodes.iter().enumerate() {
            if node.child_mask == 0 {
                continue;
            }
            // Brute force: every strict descendant's own records, never row i's own.
            let (mut flux, mut count) = (0.0, 0);
            let mut stack = vec![i];
            while let Some(row) = stack.pop() {
                for &c in &tree.child_index[row * OCTANTS..(row + 1) * OCTANTS] {
                    if c < 0 {
                        continue;
                    }
                    let child = &tree.nodes[c as usize];
                    stack.push(c as usize);
                    for k in 0..child.own {
                        flux += flux_from_abs_mag(mags[(child.first_record + k) as usize] as f64);
                        count += 1;
                    }
                }
            }
            let blob_mag = mags[(node.first_record + node.own) as usize] as f64;
            assert_eq!(node.blob, count);
            assert!((flux_from_abs_mag(blob_mag) * count as f64 - flux).abs() / flux < 1e-6);
            blobs_checked += 1;
        }
        assert!(blobs_checked > 20);
    }

    #[test]
    fn rows_sort_by_level_then_morton_and_records_lie_own_then_blob() {
        let tree = seeded_tree(11);
        let nodes = &tree.nodes;
        let root = nodes.last().unwrap();
        assert_eq!(
            (root.level as u32, root.morton),
            (SMALL_GRID.morton_bits_per_axis, 0)
        );
        for pair in nodes.windows(2) {
            assert!((pair[0].level, pair[0].morton) < (pair[1].level, pair[1].morton));
            assert_eq!(
                pair[0].first_record + pair[0].records(),
                pair[1].first_record
            );
        }
        assert_eq!(nodes[0].first_record, 0);
        let blobs = nodes.iter().filter(|n| n.child_mask != 0).count();
        assert_eq!(tree.columns.abs_mag.len(), 200 + blobs);
    }

    #[test]
    fn hand_computed_levels_at_known_magnitudes() {
        // log2(10·10^((10 − M)/5)·0.16 / 23.4): M 10 → −3.87, clamped to 0; M −3 → 4.77; M −6 → 6.76.
        let level = |m: f64| level_for_magnitude(m, &GAIA_STRATIFY, &GAIA_LIKE_GRID);
        assert_eq!([level(10.0), level(-3.0), level(-6.0)], [0, 5, 7]);
        // M −30 → 22.7, past the 10-bit root.
        assert_eq!(level(-30.0), 10);
    }

    #[test]
    fn an_octave_of_thr_moves_the_level_by_exactly_one() {
        // Fractional parts near .77 at thr, so neither thr nor 2·thr sits on a rounding boundary.
        let doubled = Stratify {
            thr: 2.0 * GAIA_STRATIFY.thr,
            ..GAIA_STRATIFY
        };
        for m in [0.0, -3.0, -6.0] {
            assert_eq!(
                level_for_magnitude(m, &doubled, &GAIA_LIKE_GRID),
                level_for_magnitude(m, &GAIA_STRATIFY, &GAIA_LIKE_GRID) + 1
            );
        }
    }
}
