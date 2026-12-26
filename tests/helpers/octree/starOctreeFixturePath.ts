import { join } from 'node:path';

/**
 * The directory of a committed, Rust-baked star octree (`stars.bin` plus `stars/`). The sets and
 * their shapes are defined in `tools/stars-rs/src/octree/fixtures.rs`, which `cargo test` keeps fresh.
 */
export function starOctreeFixturePath(set: 'tiny' | 'chunked' | 'ref200' | 'ref2000'): string {
  return join(__dirname, '../../fixtures/star-octree', set, 'star-catalog/v2');
}
