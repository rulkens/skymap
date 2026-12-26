//! Seeded records — port of `randomOctreeRecords` (`tests/fixtures/makeOctreeBuildInput.ts`) over
//! `mulberry32` (`packages/shared/src/utils/random/mulberry32.ts`), call for call, so a Rust test
//! or fixture builds the same input as its TS twin. absMag and colour come back raw (as the TS
//! `Float32Array`s hold them); a caller that wants the bake's LUT snap applies it.

use crate::population::SnappedPopulation;

/// The TS PRNG: u32 state, a uniform f64 in [0, 1) per call.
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
) -> SnappedPopulation {
    let mut rand = mulberry32(seed);
    let (lo, hi) = abs_mag_range;
    let mut input = SnappedPopulation {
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mulberry32_matches_ts() {
        // `mulberry32(7)`'s first three draws × 2^32, from the TS function.
        let mut rand = mulberry32(7);
        let draws: Vec<f64> = (0..3).map(|_| rand() * 4_294_967_296.0).collect();
        assert_eq!(draws, [50271532.0, 266108690.0, 4195786334.0]);
    }
}
