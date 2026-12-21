# Sampled trails cost ~50 ms on the first frame after boot

**Readiness:** `needs-design` · follow-up to #1232 (phone boot speed). The owner saw it on 2026-12-21 (~50 ms on the Mac).

## Where it runs

`loadSampledTracksSaga` fetches the tracks once the engine is `ready`. The
next frame `sampled-trails` is enabled, `sampledTrailsPass.draw` calls
`renderer.ensureTracks(version, ids)` (`sampledTrailRenderer.ts:90`). That
runs `buildSampledTrails` (`src/utils/trails/buildSampledTrails.ts`) for EVERY
sampled id, drawn or not, then packs hi/lo vertices and uploads them, all on
the main thread inside one frame.

## Measured (node, M-series Mac, 2026-12-21)

| track    | samples | tessellated verts | stays | ascent | tessellate | stays  |
| -------- | ------: | ----------------: | ----: | -----: | ---------: | -----: |
| 2026-qq8 |     227 |            13 569 |     1 |   0 ms |     2.2 ms | 4.4 ms |
| voyager1 |    1869 |            28 550 |     3 |   2 ms |     5.1 ms | 3.6 ms |
| voyager2 |    1993 |            32 794 |     5 |   2 ms |     6.1 ms | 5.4 ms |

`buildSampledTrails` total: 59 ms cold, 44 ms warm. The rest is
`nearTrailPiece` and `trackKmToMpc`, and the renderer's vertex packing comes on
top. A phone is likely 4–8× slower: one 200–400 ms frame right after the CTA.

## Options

1. **Bake at build time.** Every input is deterministic (track, `SAMPLED_TRAIL_MAX_SAG_KM`,
   `TRAIL_CENTRES`, planet ephemerides), so the tools can write the tessellated
   pieces into the track bin. Zero runtime cost; costs a format bump and an R2 sync.
2. **Build per id on first draw.** Cache per `(id, version)` and build only ids
   a group draws this frame (fade > 0, body present). Small diff; helps only
   while those trails are off at the boot pose.
3. Spread the build across idle frames or move it to a worker; the upload stays.

First check which groups have fade > 0 at the boot pose: if none of their
trails draw there, option 2 alone removes the boot cost.
