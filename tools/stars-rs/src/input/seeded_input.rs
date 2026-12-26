//! Seeded records over `mulberry32`
//! (`packages/shared/src/utils/random/mulberry32.ts`), so the fixtures are reproducible. absMag and
//! colour come back raw; a caller that wants the bake's LUT snap applies it.

use crate::input::population::snap::OctreeInput;

/// `mulberry32`: u32 state, a uniform f64 in [0, 1) per call.
pub(crate) fn mulberry32(seed: u32) -> impl FnMut() -> f64 {
    let mut s = seed;
    move || {
        s = s.wrapping_add(0x6d2b_79f5);
        let mut t = s;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        t ^= t >> 14;
        t as f64 / 4_294_967_296.0
    }
}

/// `n` records scattered through `[0, extent)³`, absMag uniform in `abs_mag_range`.
pub(crate) fn random_octree_records(
    n: usize,
    seed: u32,
    extent: f64,
    abs_mag_range: (f64, f64),
) -> OctreeInput {
    let mut rand = mulberry32(seed);
    let (lo, hi) = abs_mag_range;
    let mut input = OctreeInput {
        positions: Vec::new(),
        abs_mag: Vec::new(),
        colour: Vec::new(),
    };
    for _ in 0..n {
        for _ in 0..3 {
            input.positions.push(rand() * extent);
        }
        input.abs_mag.push((lo + rand() * (hi - lo)) as f32);
        input.colour.push((-0.5 + rand() * 4.0) as f32);
    }
    input
}
