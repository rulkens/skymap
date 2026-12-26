//! The quantisation grid derived from the population bounding box.

use super::Star;
use crate::format::Grid;
use rayon::prelude::*;

/// Octree grid resolution — 10 bits/axis = 1024³ leaf cells. A node's mortonIndex is a u32 and
/// 3×10 = 30 bits stay inside it; the runtime reads mortonBitsPerAxis + cellEdgePc from the
/// header rather than assuming a resolution.
pub const DEFAULT_MORTON_BITS: u32 = 10;

/// Derive the shared quantization grid from the population bounding box —
/// port of `deriveGrid` (min corner origin, largest span + 1e-9 headroom).
pub fn derive_grid(stars: &[Star], morton_bits_per_axis: u32) -> Grid {
    if stars.is_empty() {
        return Grid {
            morton_bits_per_axis,
            cell_edge_pc: 1.0,
            origin: [0.0; 3],
        };
    }
    // min/max are associative + commutative over f64 (no NaNs reach here in
    // practice; a NaN would poison the box), so the parallel
    // reduction is order-independent and thread-count-deterministic.
    let (min, max) = stars.par_iter().map(|s| (s.position, s.position)).reduce(
        || ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]),
        |(mut lo, mut hi), (a, b)| {
            for k in 0..3 {
                if a[k] < lo[k] {
                    lo[k] = a[k];
                }
                if b[k] > hi[k] {
                    hi[k] = b[k];
                }
            }
            (lo, hi)
        },
    );
    let extent = (max[0] - min[0]).max(max[1] - min[1]).max(max[2] - min[2]);
    let cells = (1u64 << morton_bits_per_axis) as f64;
    let cell_edge_pc = if extent > 0.0 {
        extent * (1.0 + 1e-9) / cells
    } else {
        1.0
    };
    Grid {
        morton_bits_per_axis,
        cell_edge_pc,
        origin: min,
    }
}
