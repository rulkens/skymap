# Async pipeline compilation at boot

> **Superseded from PR B on.** PR A (async seams) shipped as #1228. The factory conversion is replaced by
> [pipelines as data](../../specs/2026-12-20-pipelines-as-data-design.md) and its plan.

## Problem

A cold load on a mid-range Android phone (OnePlus 7T, Brave, skymap.rulkens.com, WiFi) freezes the splash
for about 4 s:

| milestone (`npm run phone -- boot`) | s    |
| ----------------------------------- | ---- |
| splash text (fcp)                   | 0.52 |
| Explore enabled                     | 1.15 |
| freeze: longest gap between frames  | 4.02 |
| Earth textures requested            | 5.73 |
| `__skymap.ready`                    | 8.02 |

What the trace shows:

- **The burst:** between 0.75 and 1.25 s the engine creates about 120 render and compute pipelines and
  160 shader modules, all with the synchronous `device.createRenderPipeline` / `createComputePipeline`.
  Each call returns in about 0.1 ms.
- **The compile:** the GPU process's main thread (`CrGpuMain`) then compiles them in `DawnCommands`
  blocks of up to 1.6 s each, about 5 s in total.
- **The stall:** the renderer's compositor waits on that thread (`RasterImplementation::Finish`), and the
  page's main thread waits on the compositor (`LayerTreeHost::~LayerTreeHost`, 4.85 s).
- **The effect:** nothing paints and no fetch starts until the compile ends.

## Evidence for the fix

- **Async compiles off the main thread.** A test page on the phone compiled the app's own captured
  descriptors (102 unique pipelines). With `create*PipelineAsync`, Dawn compiles on worker threads
  (`DawnPlatformImpl::RunWorkerTask`). The longest `CrGpuMain` task drops from 2885 ms to 84 ms, and
  the whole set finishes in 1.75 s, against 3.9 s synchronously.
- **Deduplicating identical descriptors is neutral.** Dawn already reuses them: 72 repeat creations
  were removed with no change in timings.
- **Leaving out pipelines the splash never uses** (66 of 102) shortens the freeze to 3.0 s and does not
  remove it. It is deferred, and comes back only if this change still leaves the boot too slow.

## Design

Construction becomes async end to end. The frame loop never sees a renderer whose pipelines are not
compiled.

- **Factories.** A renderer or pass factory that creates pipelines is an `async` function. It first
  creates buffers and explicit layouts synchronously, then issues every pipeline creation at once with
  `await Promise.all([device.createRenderPipelineAsync(…), …])`, and only then creates bind groups.
  `layout: 'auto'` keeps working: `getBindGroupLayout` simply runs after the await.
- **GPU handle rows.** `GpuHandleRow.construct` returns `Promise<NonNullable<EngineGpuHandles[K]>>`.
  `constructGpuHandles` awaits `Promise.all` over the rows and then writes each result onto
  `state.gpu`. No row reads an earlier row's value (searched: no `state.gpu.` read inside any row's
  `construct`), so there is no ordering to keep within a walk.
- **Layers.** `Layer.create` returns `Promise<Runtime>`, and `createLayers` instantiates all Layers with
  `Promise.all`. Layer sagas start before `create`, as today, so data fetches do not wait on compiles.
- **Readiness** needs no new concept. `runBootstrapPhases` already awaits each phase, and `startLoop` runs
  last.
- **Swap-format rebuild (HDR toggle).** The new renderer set is built while the old set keeps drawing.
  In one synchronous step, the stale-build check runs, then `context.configure`, `setSwapFormat`, the
  swap of the 6 `rebuildOnSwapFormat` rows, and the destruction of the old set. The store's desired
  format (`EngineState.desiredSwapFormat`, a getter onto `selectDesiredSwapFormat`) decides staleness: a
  build for any other format is destroyed instead of swapped in (two builds of one format are
  interchangeable, so no generation counter), and a toggle back to the live format drops the in-flight one. `ReconcileEffects.applySwapFormat` keeps its `void` signature.
- **A ratchet.** An ESLint `no-restricted-syntax` rule bans `device.createRenderPipeline(` and
  `createComputePipeline(` outside a named allowlist, so new renderers default to async.

## Ground preparation

Produced by `refactor-ground` (checkpoint signed off 2026-12-20). A from-scratch design agreed with the
sketch, except for one point: it gave each row its own promise so rows could depend on each other. That
was rejected because no row depends on another.

| touchpoint                                    | verdict  | joint                                  |
| --------------------------------------------- | -------- | -------------------------------------- |
| `GpuHandleRow.construct` + `constructGpuHandles` | contract | prep 1: async seam                  |
| `Layer.create` + `instantiateLayer` + `createLayers` | contract | prep 1: async seam (owner said yes to the Layer contract change) |
| `applySwapFormat` / `buildSwapRenderers`      | contract | prep 2: build-then-swap with a stale-format guard |
| ~90 factories                                 | growth   | `async` + `await Promise.all(create*PipelineAsync)` |
| 53 test files mocking pipeline creation       | growth   | add the async mock                     |

Prep ships as its own PR, with no behaviour change: factories stay synchronous and are wrapped. The
feature follows as a second PR.

**Left alone:**

- the compositor's draw-time pipeline cache (2 entries on the first frame);
- `generateMipChain`'s per-texture pipeline (Dawn deduplicates it);
- layers waiting for the handle rows, which makes two waves of compiles instead of one.

The measurement after the feature decides whether any of these matter.

## Success criteria

Measured with `npm run phone -- boot --url <preview or production>` on the same phone, cold, against the
baseline above:

- the longest gap between frames during boot is under 500 ms;
- Earth textures are requested before 2.5 s;
- `__skymap.ready` is no later than the baseline;
- an HDR toggle on desktop still switches the swap format with no validation errors.

## Out of scope

- Lazy or per-pass pipeline compilation, and ready-gated draws.
- Device-loss recovery.
- Explicit layouts in place of `layout: 'auto'`.
