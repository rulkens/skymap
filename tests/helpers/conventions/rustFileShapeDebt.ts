/** Rust file-shape debt (rules R1-R5 in `.claude/rules/rust-file-shape.md`): only shrinks. */
export const R1_CODE_LINES_ALLOWED = new Set<string>([
  'tools/cloud-bake-rs/src/composite.rs',
  'tools/cloud-bake-rs/src/fetch.rs',
  'tools/cloud-bake-rs/src/geofill.rs',
  'tools/cloud-bake-rs/src/maxflow.rs',
  'tools/cloud-bake-rs/src/sources.rs',
  'tools/stars-rs/src/octree/chunk.rs',
  'tools/stars-rs/src/constellations.rs',
  'tools/stars-rs/src/input/population.rs',
]);

export const R2_INLINE_TESTS_ALLOWED = new Set<string>([
  'tools/stars-rs/src/octree/chunk.rs',
  'tools/stars-rs/src/constellations.rs',
  'tools/stars-rs/src/input/population.rs',
]);

export const R3_COMMENT_BUDGET_ALLOWED = new Set<string>([
  'tools/cloud-bake-rs/src/verdict.rs',
  'tools/stars-rs/src/js/math.rs',
  'tools/stars-rs/src/octree/morton.rs',
  'tools/stars-rs/src/input/taper.rs',
]);

export const R4_FOLDER_FILES_ALLOWED = new Set<string>([
  'tools/cloud-bake-rs/src',
]);

export const R5_MAIN_WIRING_ALLOWED = new Set<string>([
  'tools/cloud-bake-rs/src/main.rs',
  'tools/stars-rs/src/main.rs',
]);
