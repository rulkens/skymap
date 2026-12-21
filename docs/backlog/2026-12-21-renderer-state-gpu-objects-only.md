# Renderer state: GPU objects only, app facts from the store

**Readiness:** `needs-design` · follow-up to #1232, owner ruling 2026-12-21. Pairs with "Renderer resources as data" (same files).

## Rule

A renderer holds GPU objects it owns, caches derived purely from them (a bind group rebuilt on a texture swap), and scratch arrays. App facts (what is loaded, which version, how many) live in the store or the asset slots and are passed in. Calls never depend on order.

## Known cases (found while reading earthRenderer and sampledTrailRenderer; not exhaustive)

| kind | case | instead |
| --- | --- | --- |
| residency mirror | `earthRenderer.hasMap('horizon')` read by `earthPass.ts:82`; `texturedBodyRenderer.hasMap` by `texturedBodiesPass.ts:91` and `bodySceneBodyPartition.ts:27` (decides which bodies draw textured) | ask the asset slot (`earth:horizon` resident) |
| version mirror | `sampledTrailRenderer.uploadedVersion` vs `trajectoryRegistry.version()` | hand the renderer the data; rebuild keyed on the data identity |
| count mirror | Milky Way cloud `starCount()` vs the live setting | planner compares against the setting it generated from, held by the planner |
| call-order state | `sampledTrailRenderer` `let slot`, reset in `beginFrame`, advanced by `drawTrail` | one `draw(pass, trails)` |

## First step

Run `entanglement-radar` over every `*Renderer.ts` (after #1232's renderer purity commit) to list every renderer field that a non-renderer reads for truth, every version/count it mirrors, and every multi-call protocol. Then decide per case.
