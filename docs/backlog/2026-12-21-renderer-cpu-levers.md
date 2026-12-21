# Renderer CPU per frame: three levers

**Readiness:** `ready` · owner ruling 2026-12-21: its own PR right after #1232.

**Measured** (perf:cpu, 300 frames, A-B-A-B ×3, main b1b0680b0 vs the branch): +0.01 to +0.12 ms per frame, deep-space poses worst (milky-way-close +0.12). Spread over many rows; the biggest are `draw:structure-markers-cosmo` and `draw:star-points`.

**Levers.**
- `drawStarPoints` and `packStructureMarkers` copy each record into scratch columns, then `writeVertices` copies it again, interleaved: write once.
- `drawStructureMarkers` calls `bindGroup()` inside the per-category loop (each call maps `layout.order` and walks the cache trie): hoist.
- `columnsFor` builds a `String(capacity)` key on every call; `sizedBufferBinding` builds an `offset:size` string.

**Measure** before and after with `npm run perf:cpu` against two servers (base and branch), per the perf skill.
