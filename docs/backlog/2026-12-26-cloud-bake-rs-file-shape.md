# cloud-bake-rs into stage folders (Rust file-shape rules)

**Problem.** `.claude/rules/rust-file-shape.md` (R1–R5) landed with stars-rs (#1270);
cloud-bake-rs still sits on the ratchet's debt list
(`tests/helpers/conventions/rustFileShapeDebt.ts`): 22 flat files in `src/`, five over
250 code lines (`geofill.rs` 653, `fetch.rs` 398, `sources.rs` 393, `maxflow.rs` 337,
`composite.rs` 253), `verdict.rs` over the comment budget, and a `main.rs` that holds more
than CLI wiring.

**Fix shape.** Own PR (owner ruling 2026-12-26). Group the files into stage folders
(`<stage>.rs` beside `<stage>/`, no `mod.rs`), split the five big files along their
concerns, move flag parsing into `cli.rs`. Pure moves only; the debt list ends empty.

**Landmine.** `geofill.rs` has no tests. Prove the split with a before/after byte compare
of one baked day from cached inputs (the README's local run), not only `cargo test`.
