---
paths:
  - "tools/*-rs/**/*.rs"
---

**Rust file shape** (`tools/stars-rs`, `tools/cloud-bake-rs`): `tests/conventions/rustFileShape.test.ts` enforces R1-R5; its debt list is `tests/helpers/conventions/rustFileShapeDebt.ts` and only shrinks.

- **R1: at most 250 code lines per `.rs` file**, outside its `#[cfg(test)]` module and not counting `tests.rs` files, which are test code (a code line is non-blank and not a `//` comment). A file that long holds more than one concern; split it.
- **R2: an inline `#[cfg(test)] mod tests { … }` holds at most 150 non-blank lines, and comes last in its file.** A bigger one moves to `<module>/tests.rs`, declared `#[cfg(test)] mod tests;`, so the code stays readable above its tests.
- **R3: the comment budget of `docs/superpowers/conventions/comments.md`:** the module header (leading `//`/`//!` run) is at most 10 lines, and comment lines (`//`, `///`, `//!`) are at most half the code lines. Comments that outgrow the code rot first and bury the why they exist to carry.
- **R4: a folder holds at most 8 `.rs` files**, `tests.rs` not counted. A stage gets a folder (`<stage>.rs` beside `<stage>/`, no `mod.rs`), so a reader finds the pipeline's shape from the tree.
- **R5: `main.rs` is CLI wiring only**: `mod`, `use` and `fn main`; flag parsing lives in `cli.rs`. Logic in `main.rs` can't be unit-tested or reused.
