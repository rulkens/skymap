# Port the Rust star builder to the v2 octree

**Readiness:** `ready` (ruled: port, not drop). **Surfaced:** 2026-10-11, ruling on #885. **Rulings 2026-12-25:** the Rust builder becomes the only star builder; the TypeScript one retires.

`tools/stars-rs` writes only the v1 SKST tiers, which no shipped source reads (`gaia-stars` is `format: 'octree'`). The published v2 octree comes from the TypeScript `npm run build-stars` (a 16 GB heap, 22 min with the dust column on a loaded machine). The Rust build needs the TypeScript builder's chunking (`tools/octree/`), the frozen-LUT bin snapping and the nesting of the index. Its dereddening (`dust.rs`, pinned to the TypeScript column by `dustColumnTau.rustFixture.test.ts`) already matches and carries over. Its own plan, which ends by:

- deleting `tools/stars/buildStars.ts` and the `build-stars` script (the TypeScript builder retires);
- deleting the v1 SKST output and its reader path (`starOctreeFromSkst`, `StarCatalogFormat` `'skst'`, `star-catalog/v1/`);
- restating the parity contract in `tools/stars-rs/README.md` for the octree.
